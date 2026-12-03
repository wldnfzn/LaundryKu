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
              style={({ pressed }) => [
                styles.keyBtn,
                pressed && styles.keyPressed,
                disabled && styles.keyDisabled,
              ]}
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
    backgroundColor: '#E8EEF5',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    shadowColor: '#94A3B8',
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  label: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  displayRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    minWidth: 52,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#94A3B8',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 4,
  },
  stepText: { fontSize: 22, fontWeight: '700', color: '#0F766E' },
  valueBox: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#DDE5EE',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  valueText: { fontSize: 22, fontWeight: '700', color: '#1E293B' },
  unitText: { fontSize: 14, fontWeight: '600', color: '#475569' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  keyBtn: {
    width: '31.5%',
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#E8EEF5',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#94A3B8',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  keyPressed: {
    backgroundColor: '#DCE4ED',
    elevation: 1,
  },
  keyDisabled: { opacity: 0.3 },
  keyText: { fontSize: 16, fontWeight: '600', color: '#1E293B' },
});
