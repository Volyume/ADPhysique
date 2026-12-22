require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'TrackerIntake'
  s.version        = package['version'] || '1.0.0'
  s.summary        = 'Volyume read-only food intake from Apple Health'
  s.description    = 'Reads dietary energy, protein, carbohydrate and fat samples that another food tracker wrote to Apple Health. Never writes.'
  s.author         = 'Volyume'
  s.homepage       = 'https://volyume.app'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.0' }
  s.swift_version  = '5.4'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = '*.swift'
end
