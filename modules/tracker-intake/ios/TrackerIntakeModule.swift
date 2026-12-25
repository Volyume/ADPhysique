import ExpoModulesCore
import Foundation
import HealthKit

// Read-only bridge to the food another tracker wrote to Apple Health.
// Four quantity types are read: dietary energy, protein, carbohydrate and
// total fat. Nothing is ever written to Apple Health.
//
// Apple hides whether read access was granted, so `hasAccess` is always
// reported as unknown here; an empty read means "nothing received", never
// "nothing eaten". The JavaScript side holds that rule.

private struct NutrientSpec {
  let key: String
  let field: String
  let identifier: HKQuantityTypeIdentifier
  let unit: HKUnit
}

private final class ReadBox: @unchecked Sendable {
  let lock = NSLock()
  var upserts: [[String: Any]] = []
  var deleted: [String] = []
  var anchors: [String: HKQueryAnchor] = [:]
  var failure: String?
  var locked = false
}

public class TrackerIntakeModule: Module {
  private static let backgroundKey = "volyume.trackerIntake.background"
  private static let changeEvent = "onIntakeChanged"

  private static let specs: [NutrientSpec] = [
    NutrientSpec(key: "e", field: "kcal", identifier: .dietaryEnergyConsumed, unit: HKUnit.kilocalorie()),
    NutrientSpec(key: "p", field: "proteinG", identifier: .dietaryProtein, unit: HKUnit.gram()),
    NutrientSpec(key: "c", field: "carbsG", identifier: .dietaryCarbohydrates, unit: HKUnit.gram()),
    NutrientSpec(key: "f", field: "fatG", identifier: .dietaryFatTotal, unit: HKUnit.gram()),
  ]

  private var healthStore: HKHealthStore?
  private var observers: [HKObserverQuery] = []
  private let observerLock = NSLock()

  private func store() -> HKHealthStore? {
    guard HKHealthStore.isHealthDataAvailable() else { return nil }
    if healthStore == nil { healthStore = HKHealthStore() }
    return healthStore
  }

  public func definition() -> ModuleDefinition {
    Name("TrackerIntake")

    Events(TrackerIntakeModule.changeEvent)

    OnCreate {
      // Only a person who connected a tracker has this set, so the health
      // store is never touched for anyone else.
      if UserDefaults.standard.bool(forKey: TrackerIntakeModule.backgroundKey) {
        self.startObservers()
      }
    }

    AsyncFunction("getStatus") { () -> [String: Any] in
      let available = HKHealthStore.isHealthDataAvailable()
      var status: [String: Any] = [
        "available": available,
        "reason": NSNull(),
        "hasAccess": NSNull(),
        "backgroundAccess": NSNull(),
      ]
      if !available {
        status["reason"] = "unsupported"
      }
      return status
    }

    AsyncFunction("requestAccess") { (promise: Promise) in
      guard let store = self.store() else {
        promise.resolve(false)
        return
      }
      var readTypes = Set<HKObjectType>()
      for spec in TrackerIntakeModule.specs {
        if let type = HKObjectType.quantityType(forIdentifier: spec.identifier) {
          readTypes.insert(type)
        }
      }
      store.requestAuthorization(toShare: nil, read: readTypes) { shown, _ in
        promise.resolve(shown)
      }
    }

    AsyncFunction("openHealthSettings") { () -> Bool in
      return false
    }

    AsyncFunction("setBackgroundEnabled") { (on: Bool) -> Bool in
      UserDefaults.standard.set(on, forKey: TrackerIntakeModule.backgroundKey)
      if on {
        self.startObservers()
      } else {
        self.stopObservers()
      }
      return true
    }

    AsyncFunction("readChanges") { (cursor: String?, sinceMs: Double, promise: Promise) in
      guard let store = self.store() else {
        promise.reject("ERR_TRACKER_UNAVAILABLE", "Health data is not available on this device")
        return
      }
      let anchors = TrackerIntakeModule.decodeCursor(cursor)
      let since = Date(timeIntervalSince1970: sinceMs / 1000.0)
      let predicate = HKQuery.predicateForSamples(withStart: since, end: nil, options: [])
      let box = ReadBox()
      let group = DispatchGroup()
      for spec in TrackerIntakeModule.specs {
        guard let type = HKObjectType.quantityType(forIdentifier: spec.identifier) else { continue }
        group.enter()
        let query = HKAnchoredObjectQuery(
          type: type,
          // The date window is applied by the query only on a first read. A
          // read from an anchor carries no predicate, so a removal can never
          // be filtered out with it; its samples are windowed below instead.
          predicate: anchors?[spec.key] == nil ? predicate : nil,
          anchor: anchors?[spec.key],
          limit: HKObjectQueryNoLimit
        ) { _, samples, deletedObjects, newAnchor, error in
          box.lock.lock()
          if let error = error {
            // The domain and code let the JavaScript side tell causes apart;
            // the description alone is in the phone's language. HealthKit
            // code 6 is errorDatabaseInaccessible: the phone is locked.
            let detail = error as NSError
            box.failure = "[\(detail.domain):\(detail.code)] \(detail.localizedDescription)"
            box.locked = detail.domain == "com.apple.healthkit" && detail.code == 6
          } else {
            for sample in samples ?? [] {
              if let quantitySample = sample as? HKQuantitySample, quantitySample.startDate >= since {
                box.upserts.append(TrackerIntakeModule.sampleMap(quantitySample, spec))
              }
            }
            for removed in deletedObjects ?? [] {
              box.deleted.append(removed.uuid.uuidString)
            }
            if let newAnchor = newAnchor {
              box.anchors[spec.key] = newAnchor
            }
          }
          box.lock.unlock()
          group.leave()
        }
        store.execute(query)
      }
      group.notify(queue: DispatchQueue.global(qos: .utility)) {
        box.lock.lock()
        let failure = box.failure
        let locked = box.locked
        let result: [String: Any] = [
          "cursor": TrackerIntakeModule.encodeCursor(box.anchors),
          // A read with no usable cursor is a full snapshot from sinceMs.
          "reset": anchors == nil,
          "upserts": box.upserts,
          "deletedIds": anchors == nil ? [String]() : box.deleted,
        ]
        box.lock.unlock()
        if let failure = failure {
          promise.reject(locked ? "ERR_TRACKER_LOCKED" : "ERR_TRACKER_READ", failure)
        } else {
          promise.resolve(result)
        }
      }
    }
  }

  // MARK: - Samples

  private static func sampleMap(_ sample: HKQuantitySample, _ spec: NutrientSpec) -> [String: Any] {
    let source = sample.sourceRevision.source
    var out: [String: Any] = [
      "id": sample.uuid.uuidString,
      "sourceId": source.bundleIdentifier,
      "sourceName": source.name,
      "startMs": sample.startDate.timeIntervalSince1970 * 1000.0,
      "endMs": sample.endDate.timeIntervalSince1970 * 1000.0,
      "offsetMin": NSNull(),
      "kcal": NSNull(),
      "proteinG": NSNull(),
      "carbsG": NSNull(),
      "fatG": NSNull(),
      "mealType": NSNull(),
      "name": NSNull(),
    ]
    out[spec.field] = sample.quantity.doubleValue(for: spec.unit)
    if let food = sample.metadata?[HKMetadataKeyFoodType] as? String, !food.isEmpty {
      out["name"] = food
    }
    if let zoneName = sample.metadata?[HKMetadataKeyTimeZone] as? String,
       let zone = TimeZone(identifier: zoneName) {
      out["offsetMin"] = zone.secondsFromGMT(for: sample.startDate) / 60
    }
    return out
  }

  // MARK: - Cursor (one archived anchor per nutrient, as JSON)

  private static func encodeCursor(_ anchors: [String: HKQueryAnchor]) -> String {
    var out: [String: String] = [:]
    for (key, anchor) in anchors {
      if let data = try? NSKeyedArchiver.archivedData(withRootObject: anchor, requiringSecureCoding: true) {
        out[key] = data.base64EncodedString()
      }
    }
    guard let json = try? JSONSerialization.data(withJSONObject: out, options: []),
          let text = String(data: json, encoding: .utf8) else {
      return ""
    }
    return text
  }

  private static func decodeCursor(_ cursor: String?) -> [String: HKQueryAnchor]? {
    guard let cursor = cursor, !cursor.isEmpty,
          let data = cursor.data(using: .utf8),
          let parsed = try? JSONSerialization.jsonObject(with: data, options: []),
          let raw = parsed as? [String: String] else {
      return nil
    }
    var out: [String: HKQueryAnchor] = [:]
    for spec in specs {
      guard let encoded = raw[spec.key],
            let bytes = Data(base64Encoded: encoded),
            let anchor = try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: bytes) else {
        // One missing or unreadable anchor makes the whole cursor unusable,
        // so the next read is a clean full snapshot.
        return nil
      }
      out[spec.key] = anchor
    }
    return out
  }

  // MARK: - Background delivery

  private func startObservers() {
    guard let store = self.store() else { return }
    observerLock.lock()
    defer { observerLock.unlock() }
    if !observers.isEmpty { return }
    for spec in TrackerIntakeModule.specs {
      guard let type = HKObjectType.quantityType(forIdentifier: spec.identifier) else { continue }
      let query = HKObserverQuery(sampleType: type, predicate: nil) { [weak self] _, completionHandler, error in
        if error == nil {
          self?.sendEvent(TrackerIntakeModule.changeEvent, [:])
        }
        // Give the JavaScript side a moment to read and store the change
        // before telling the system this delivery is handled.
        DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + 15.0) {
          completionHandler()
        }
      }
      store.execute(query)
      observers.append(query)
      store.enableBackgroundDelivery(for: type, frequency: .hourly) { _, _ in }
    }
  }

  private func stopObservers() {
    guard let store = self.store() else { return }
    observerLock.lock()
    defer { observerLock.unlock() }
    for query in observers {
      store.stop(query)
    }
    observers.removeAll()
    for spec in TrackerIntakeModule.specs {
      guard let type = HKObjectType.quantityType(forIdentifier: spec.identifier) else { continue }
      store.disableBackgroundDelivery(for: type) { _, _ in }
    }
  }
}
