import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { createMotorcycle, listMotorcycles } from '../data/motorcycleRepository';
import type { Motorcycle } from '../types/motorcycle';
import { useTheme } from '../theme';
import { Button } from './Button';
import { createStyles } from './MotorcycleSelector.styles';

interface MotorcycleSelectorProps {
  selectedId: string | null;
  onSelect: (motorcycle: Motorcycle) => void;
  disabled?: boolean;
}

/** Lista as motas guardadas no telemóvel, deixa escolher qual está a usar, e permite registar uma nova. */
export function MotorcycleSelector({ selectedId, onSelect, disabled }: MotorcycleSelectorProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [nickname, setNickname] = useState('');

  const loadMotorcycles = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listMotorcycles();
      setMotorcycles(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar as motas.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMotorcycles();
  }, [loadMotorcycles]);

  const resetForm = () => {
    setMake('');
    setModel('');
    setYear('');
    setNickname('');
    setSaveError(null);
  };

  const handleSave = async () => {
    const parsedYear = parseInt(year, 10);

    if (!make.trim() || !model.trim()) {
      setSaveError('Marca e modelo são obrigatórios.');
      return;
    }
    if (!Number.isFinite(parsedYear)) {
      setSaveError('Indica um ano válido.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const created = await createMotorcycle({
        make: make.trim(),
        model: model.trim(),
        year: parsedYear,
        nickname: nickname.trim() || `${make.trim()} ${model.trim()}`,
      });
      setMotorcycles((prev) => [...prev, created]);
      onSelect(created);
      resetForm();
      setIsAdding(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falha ao registar a mota.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.stateText}>A carregar as motas.</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateBox}>
        <Text style={styles.errorText}>{error}</Text>
        <Button label="Tentar novamente" variant="glass" onPress={loadMotorcycles} />
      </View>
    );
  }

  return (
    <View>
      {motorcycles.length === 0 && !isAdding && (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>Ainda não tens nenhuma mota registada.</Text>
        </View>
      )}

      {motorcycles.map((motorcycle, index) => {
        const isSelected = motorcycle.id === selectedId;
        return (
          <Pressable
            key={motorcycle.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => onSelect(motorcycle)}
            style={[styles.row, index > 0 && styles.rowSpaced, isSelected && styles.rowSelected]}
          >
            <View>
              <Text style={styles.nickname}>{motorcycle.nickname || `${motorcycle.make} ${motorcycle.model}`}</Text>
              <Text style={styles.details}>
                {motorcycle.make} {motorcycle.model}, {motorcycle.year}
              </Text>
            </View>
            {isSelected && <Text style={styles.active}>Ativa</Text>}
          </Pressable>
        );
      })}

      {isAdding ? (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            value={make}
            onChangeText={setMake}
            placeholder="Marca (ex: CFMOTO)"
            placeholderTextColor={colors.muted}
          />
          <TextInput
            style={styles.input}
            value={model}
            onChangeText={setModel}
            placeholder="Modelo (ex: 450 SR)"
            placeholderTextColor={colors.muted}
          />
          <TextInput
            style={styles.input}
            value={year}
            onChangeText={setYear}
            placeholder="Ano (ex: 2024)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
          />
          <TextInput
            style={styles.input}
            value={nickname}
            onChangeText={setNickname}
            placeholder="Alcunha (opcional)"
            placeholderTextColor={colors.muted}
          />

          {saveError && <Text style={styles.errorText}>{saveError}</Text>}

          <View style={styles.actions}>
            <View style={styles.action}>
              <Button
                label="Cancelar"
                variant="glass"
                disabled={isSaving}
                onPress={() => {
                  setIsAdding(false);
                  resetForm();
                }}
              />
            </View>
            <View style={styles.action}>
              <Button label={isSaving ? 'A guardar' : 'Guardar'} disabled={isSaving} onPress={handleSave} />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.add}>
          <Button label="Adicionar mota" variant="glass" disabled={disabled} onPress={() => setIsAdding(true)} />
        </View>
      )}
    </View>
  );
}
