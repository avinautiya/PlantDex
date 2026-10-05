import { StyleSheet, Text, type TextProps } from 'react-native';
import { colors, type } from '../design/tokens';

export function FieldLabel({ style, ...props }: TextProps) {
  return <Text {...props} style={[styles.label, style]} />;
}

const styles = StyleSheet.create({ label: { ...type.fieldLabel, color: colors.fern } });
