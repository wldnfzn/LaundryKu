import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface OnScreenNumpadProps {
  label: string;
  value: string;
  unit: string;
  allowDecimal?: boolean;
  onChange: (next: string) => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'DEL'];

export function OnScreenNumpad({
  label,
  value,
  unit,
  allowDecimal = false,
  onChange,
}: OnScreenNumpadProps) {
  function handleKey(key: string) {
    if (key === 'DEL') {
      onChange(value.length > 1 ? value.slice(0, -1) : '0');
      return;
    }
    if (key === '.') {
      if (!allowDecimal || value.includes('.')) return;
      onChange(`${value || '0'}.`);
      return;
    }
    onChange(value === '0' ? key : `${value}${key}`);
  }

  function step(delta: number) {
    const num = Number(value || '0') + delta;
    if (num < 0) return;
    onChange(allowDecimal ? String(Math.round(num * 10) / 10) : String(Math.round(num)));
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.displayRow}>
        <Pressable style={styles.stepBtn} onPress={() => step(allowDecimal ? -0.5 : -1)}>
          <Text style={styles.stepText}>-</Text>
        </Pressable>
        <View style={styles.valueBox}>
          <Text style={styles.valueText}>{value || '0'}</Text>
          <Text style={styles.unitText}>{unit}</Text>
        </View>
        <Pressable style={styles.stepBtn} onPress={() => step(allowDecimal ? 0.5 : 1)}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {KEYS.map((k) => {
          const disabled = k === '.' && !allowDecimal;
          return (
            <Pressable
              key={k}
              disabled={disabled}
              onPress={() => handleKey(k)}
              style={[styles.keyBtn, disabled && styles.keyDisabled]}
            >
              <Text style={styles.keyText}>{k === 'DEL' ? 'Hapus' : k}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  label: { fontSize: 14, fontWeight: '600', color: '#18181B' },
  displayRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    minWidth: 52,
    minHeight: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  stepText: { fontSize: 22, fontWeight: '700', color: '#18181B' },
  valueBox: {
    flex: 1,
    minHeight: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0F766E',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  valueText: { fontSize: 22, fontWeight: '700', color: '#18181B' },
  unitText: { fontSize: 14, color: '#64748B' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  keyBtn: {
    width: '31.5%',
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyDisabled: { opacity: 0.3 },
  keyText: { fontSize: 16, fontWeight: '600', color: '#18181B' },
});
