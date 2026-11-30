import { StatusBar } from "expo-status-bar";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";
import {
  LocaleSelector,
  GenericTranslationProvider,
  Num,
  Plural,
  T,
  Var,
  useLocaleDirection,
  useGenericTranslation,
  useRTLReloadNeeded,
} from "@generic-translation/react-native";

// Metro needs literal require() calls; the functions load each JSON lazily.
const translations = {
  es: () => require("./locales/es.json"),
  fr: () => require("./locales/fr.json"),
  ar: () => require("./locales/ar.json"),
};

export default function App() {
  return (
    <GenericTranslationProvider
      defaultLocale="en"
      locales={["es", "fr", "ar"]}
      translations={translations}
      applyRTL
      fallback={null}
    >
      <Home />
      <StatusBar style="auto" />
    </GenericTranslationProvider>
  );
}

function Home() {
  const t = useGenericTranslation();
  const direction = useLocaleDirection();
  const reloadNeeded = useRTLReloadNeeded();
  const unread = 3;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.title}>
          <T>Welcome to Generic Translation</T>
        </Text>
        <Text style={styles.body}>
          <T>
            Hello <Text style={styles.bold}><Var name="user">Ada</Var></Text>, you have{" "}
            <Plural n={unread} one="one new message">
              <Num>{unread}</Num> new messages
            </Plural>
            .
          </T>
        </Text>
        <Text style={styles.meta}>{t("Layout direction: {dir}", { dir: direction })}</Text>
        {reloadNeeded ? (
          <Text style={styles.warning}>
            <T>Restart the app to apply the new layout direction.</T>
          </Text>
        ) : null}
        <LocaleSelector variant="inline" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f4f4f5", justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 20, gap: 12 },
  title: { fontSize: 24, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 24 },
  bold: { fontWeight: "700" },
  meta: { fontSize: 13, color: "#52525b" },
  warning: { fontSize: 14, color: "#b45309" },
});
