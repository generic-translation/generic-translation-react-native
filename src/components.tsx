import { useContext, useMemo, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { getLocaleProperties } from "@generic-translation/core";
import { GenericTranslationContext } from "@generic-translation/react";

export interface LocaleSelectorProps {
  /** Restrict or reorder the offered locales. Defaults to all provider locales. */
  locales?: string[];
  /** Override the label of individual locales. */
  names?: Record<string, string>;
  /** Prefix each label with the locale's flag emoji. */
  showEmoji?: boolean;
  /**
   * `"inline"` (default): every language is a button in a wrapping row.
   * `"modal"`: one button showing the current language; tapping opens a sheet with the list.
   */
  variant?: "inline" | "modal";
  /** Accessibility label of the group / trigger. Default `"Language"`. */
  accessibilityLabel?: string;
  /** Label of the close button in the `"modal"` variant. Default `"Close"`. */
  closeLabel?: string;
  /** Called after the user picks a locale (the switch itself is handled for you). */
  onChange?: (locale: string) => void;
  style?: StyleProp<ViewStyle>;
  itemStyle?: StyleProp<ViewStyle>;
  selectedItemStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  selectedTextStyle?: StyleProp<TextStyle>;
  testID?: string;
}

function labelFor(locale: string, props: Pick<LocaleSelectorProps, "names" | "showEmoji">): string {
  let label = props.names?.[locale];
  let emoji = "";
  if (label === undefined || props.showEmoji) {
    try {
      const info = getLocaleProperties(locale, locale);
      label ??= info.nativeName;
      emoji = info.emoji;
    } catch {
      label ??= locale;
    }
  }
  return props.showEmoji && emoji ? `${emoji} ${label}` : label;
}

/**
 * Accessible language picker built from React Native primitives only. Each language is listed in
 * its own name; options are `radio` buttons with a `selected` state inside a `radiogroup`.
 */
export function LocaleSelector(props: LocaleSelectorProps): ReactNode {
  const ctx = useContext(GenericTranslationContext);
  const [open, setOpen] = useState(false);
  const options = props.locales ?? ctx.locales;
  const groupLabel = props.accessibilityLabel ?? "Language";
  const labels = useMemo(
    () => options.map((locale) => ({ locale, label: labelFor(locale, props) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [options.join(","), props.names, props.showEmoji],
  );

  const choose = (locale: string) => {
    void ctx.setLocale(locale);
    props.onChange?.(locale);
    setOpen(false);
  };

  const items = labels.map(({ locale, label }) => {
    const selected = locale === ctx.locale;
    return (
      <Pressable
        key={locale}
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ selected, busy: ctx.isLoading || undefined }}
        accessibilityLanguage={locale}
        onPress={() => choose(locale)}
        style={[styles.item, props.itemStyle, selected && styles.selectedItem, selected && props.selectedItemStyle]}
        testID={props.testID ? `${props.testID}-${locale}` : undefined}
      >
        <Text style={[styles.text, props.textStyle, selected && styles.selectedText, selected && props.selectedTextStyle]}>{label}</Text>
      </Pressable>
    );
  });

  if (props.variant === "modal") {
    const current = labels.find((entry) => entry.locale === ctx.locale)?.label ?? ctx.locale;
    return (
      <View style={props.style} testID={props.testID}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${groupLabel}: ${current}`}
          accessibilityState={{ expanded: open, busy: ctx.isLoading || undefined }}
          onPress={() => setOpen(true)}
          style={[styles.item, props.itemStyle]}
          testID={props.testID ? `${props.testID}-trigger` : undefined}
        >
          <Text style={[styles.text, props.textStyle]}>{current}</Text>
        </Pressable>
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            <View style={styles.sheet} accessibilityViewIsModal>
              <ScrollView accessibilityRole="radiogroup" accessibilityLabel={groupLabel}>
                {items}
              </ScrollView>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={props.closeLabel ?? "Close"}
                onPress={() => setOpen(false)}
                style={styles.item}
              >
                <Text style={[styles.text, props.textStyle]}>{props.closeLabel ?? "Close"}</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={groupLabel}
      style={[styles.row, props.style]}
      testID={props.testID}
    >
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  item: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: "#c4c4cc", justifyContent: "center" },
  selectedItem: { backgroundColor: "#1f2937", borderColor: "#1f2937" },
  text: { fontSize: 16, color: "#111827" },
  selectedText: { color: "#ffffff", fontWeight: "600" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#ffffff", padding: 16, gap: 8, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "70%" },
});
