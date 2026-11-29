/**
 * Barcode scan, label scan and Add custom food (LOC-767). The camera is drawn
 * as an ink block with the app's reticle and hint (no camera in a preview).
 * Strings: ScanBarcodeScreen.js (hint, links, manual-entry sheet), ScanLabelScreen.js
 * (hints, miss banner, arrival choice), AddCustomFoodScreen.js (labels, notes).
 * A barcode miss goes to the label scan with the barcode carried across
 * (ScanBarcodeScreen.js lookupAndRoute), so the miss frames are label-scan states.
 * route.params: ScanBarcode { manual }; ScanLabel { prefillBarcode, choice }; AddCustomFood { prefillBarcode }.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { T, Page, Panel, PrimaryButton, SecondaryButton, TextAction, SheetSurface, SectionHead, pv } from '../../kit';
import { ModalBar, Field } from './common';
import { SAMPLE_BARCODE } from './data';

function Camera({ top, children, hint }) {
  return (
    <View style={styles.camera} testID="camera-drawn">
      {top}
      <View style={styles.reticle} />
      <T role="body" tone="onInk" style={styles.hint}>{hint}</T>
      {children}
    </View>
  );
}

function CameraLink({ label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.camLink}>
      <T role="label" tone="onInk" style={styles.center}>{label}</T>
    </Pressable>
  );
}

export function ScanBarcode({ navigation, route }) {
  const [manual, setManual] = useState(!!route?.params?.manual);
  return (
    <View style={styles.fill}>
      <Page header={<ModalBar title="Scan barcode" navigation={navigation} />}>
        <Camera hint="Point at a barcode">
          <View style={styles.camBottom}>
            <CameraLink label="Enter barcode number" onPress={() => setManual(true)} />
            <CameraLink label="No barcode? Scan the label" onPress={() => navigation.navigate('ScanLabel')} />
          </View>
        </Camera>
      </Page>
      {manual ? (
        <View style={styles.overlay}>
          <View style={styles.scrim} />
          <SheetSurface title="Enter barcode number" onClose={() => setManual(false)}>
            <T role="sub" tone="muted">Type the number printed under the barcode, 8 to 14 digits.</T>
            <Field label="Barcode number" placeholder={`e.g. ${SAMPLE_BARCODE}`} />
            <View style={styles.lookup}><PrimaryButton label="Look up" accessibilityHint="Looks the number up in the food library" onPress={() => navigation.navigate('ScanLabel', { prefillBarcode: SAMPLE_BARCODE, choice: true })} /></View>
          </SheetSurface>
        </View>
      ) : null}
    </View>
  );
}

export function ScanLabel({ navigation, route }) {
  const bc = route?.params?.prefillBarcode;
  const [choice, setChoice] = useState(!!route?.params?.choice);
  const toCustom = () => navigation.navigate('AddCustomFood', bc ? { prefillBarcode: bc } : undefined);
  return (
    <View style={styles.fill}>
      <Page header={<ModalBar title="Scan the label" navigation={navigation} />}>
        <Camera
          hint="Front of pack (1 of 2)"
          top={bc ? (
            <View style={styles.banner}>
              <Panel>
                <T role="label" style={styles.bannerTitle}>{`Barcode ${bc} not in our food library`}</T>
                <T role="detail" tone="muted" style={styles.bannerBody}>Scan the front for the name, then the nutrition panel.</T>
              </Panel>
            </View>
          ) : null}
        >
          <View style={styles.camBottom}>
            <Pressable accessibilityRole="button" accessibilityLabel="Capture front of pack" onPress={toCustom} style={styles.shutter}><View style={styles.shutterIn} /></Pressable>
            <CameraLink label="Skip name" onPress={toCustom} />
            {bc ? <CameraLink label="Type it in" onPress={toCustom} /> : null}
          </View>
        </Camera>
      </Page>
      {choice ? (
        <View style={styles.overlay}>
          <View style={styles.scrim} />
          <View style={styles.choice}>
            <T role="sheetTitle" accessibilityRole="header">Not in the food library yet</T>
            <T role="sub" tone="muted" style={styles.choiceBody}>Fix it once and it's yours. Scan the label, about 30 seconds, or type it in. The barcode is saved either way, so next time it scans instantly.</T>
            <PrimaryButton label="Scan the label" onPress={() => setChoice(false)} />
            <View style={styles.choiceLink}><TextAction label="Type it in" icon={null} onPress={toCustom} /></View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function AddCustomFood({ navigation, route }) {
  const bc = route?.params?.prefillBarcode;
  return (
    <Page header={<ModalBar title="New food" navigation={navigation} />}>
      <T role="sub" tone="muted">Save this food, then add it to your diary.</T>
      {bc ? <T role="detail" tone="muted" style={styles.note}>{`Scanned barcode: ${bc}`}</T> : null}
      <Field label="Name" placeholder="Chicken breast, raw" />
      <Field label="Brand (optional)" placeholder="Tesco" />
      <View style={styles.head}><SectionHead title="Per 100 g" /></View>
      <View style={styles.two}><Field flex label="Calories" placeholder="0" suffix="kcal" /><Field flex label="Protein" placeholder="0" suffix="g" /></View>
      <View style={styles.two}><Field flex label="Carbs" placeholder="0" suffix="g" /><Field flex label="Fat" placeholder="0" suffix="g" /></View>
      <View style={styles.two}><Field flex label="Fibre (optional)" placeholder="0" suffix="g" /><Field flex label="Sugars (optional)" placeholder="0" suffix="g" /></View>
      <View style={styles.two}><Field flex label="Salt (optional)" placeholder="0" suffix="g" /></View>
      <View style={styles.head}><SectionHead title="Portions" /></View>
      <Field label="Serving name (optional)" placeholder="e.g. slice, cup, tin" />
      <Field label="Serving (g)" value="100" suffix="g" />
      <View style={styles.link}><TextAction label="Add another portion" accessibilityLabel="Add another portion, such as 1 slice or 1 mug" /></View>
      <View style={styles.head}><SectionHead title="Quantity eaten" /></View>
      <Field label="Eaten (g)" value="100" suffix="g" />
      <T role="detail" tone="muted" style={styles.note}>The first portion is this food's usual portion, saved for next time. Eaten is how much you had today, logged now.</T>
      <T role="detail" tone="muted" style={styles.note}>100 g works out to 0 kcal · 0 g protein · 0 g carbs · 0 g fat.</T>
      <View style={styles.link}><TextAction label="Vitamins and minerals (optional)" icon={null} /></View>
      <View style={styles.save}><PrimaryButton label="Save and add to diary" onPress={() => navigation.navigate('Nutrition')} /></View>
      <View style={styles.save}><SecondaryButton label="Save the food" onPress={() => navigation.goBack()} /></View>
    </Page>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  camera: { minHeight: 560, backgroundColor: pv.color.ink, borderRadius: pv.round.panel, alignItems: 'center', justifyContent: 'center', padding: 16, marginTop: 6 },
  reticle: { width: 240, maxWidth: '90%', height: 160, borderWidth: 2, borderColor: pv.color.onInk, borderRadius: pv.round.secondary },
  hint: { marginTop: 14, textAlign: 'center' },
  camBottom: { alignItems: 'center', marginTop: 20 },
  camLink: { minHeight: pv.hit.min, justifyContent: 'center', paddingHorizontal: 12 },
  center: { textAlign: 'center' },
  banner: { alignSelf: 'stretch', marginBottom: 20 },
  bannerTitle: { marginTop: 10 },
  bannerBody: { marginTop: 2, marginBottom: 10 },
  shutter: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: pv.color.onInk, alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: 48, height: 48, borderRadius: 24, backgroundColor: pv.color.onInk },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: pv.color.scrim },
  lookup: { marginTop: 14 },
  choice: { backgroundColor: pv.color.paper, borderTopLeftRadius: pv.round.sheet, borderTopRightRadius: pv.round.sheet, padding: 24, paddingBottom: 32 },
  choiceBody: { marginTop: 8, marginBottom: 16 },
  choiceLink: { alignItems: 'center', marginTop: 4 },
  head: { marginTop: 18 },
  two: { flexDirection: 'row', gap: 12 },
  note: { marginTop: 12 },
  link: { marginTop: 8 },
  save: { marginTop: 14 },
});
