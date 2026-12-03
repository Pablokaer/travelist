import { useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAirportSearch, type Airport, type AirportSearch } from './airports-api';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/icon';
import { ErrorState, LoadingState } from '@/components/states';
import { Tappable } from '@/components/tappable';
import { Text } from '@/components/text';
import { flagEmoji } from '@/lib/format';
import { MIN_TOUCH, radius, spacing } from '@/theme/colors';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/use-theme';

type Props = {
  title: string;
  visible: boolean;
  onClose: () => void;
  onPick: (airport: Airport) => void;
  search?: AirportSearch;
};

/** Searches airports by city, name or IATA code and returns the one picked. */
export function AirportSearchSheet({ title, visible, onClose, onPick, search }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      action={<Button compact variant="ghost" label={t('common.done')} onPress={onClose} />}>
      <View
        style={[styles.search, { backgroundColor: theme.surfaceMuted, borderColor: theme.border }]}>
        <Icon name="search" size={18} color={theme.textSecondary} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={t('airportPicker.search')}
          accessibilityLabel={t('airportPicker.search')}
          placeholderTextColor={theme.textSecondary}
          autoCorrect={false}
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>
      <AirportResults query={query} search={search} onPick={onPick} />
    </Sheet>
  );
}

type ResultsProps = { query: string; search?: AirportSearch; onPick: (airport: Airport) => void };

function AirportResults({ query, search, onPick }: ResultsProps) {
  const { t } = useTranslation();
  const results = useAirportSearch(query, search);
  if (results.fetchStatus === 'idle' && !results.data) {
    return <EmptyText text={t('airportPicker.typeMore')} />;
  }
  if (results.isPending) return <LoadingState />;
  if (results.isError) return <ErrorState onRetry={() => results.refetch()} />;
  return (
    <FlatList
      data={results.data}
      keyExtractor={(a) => a.iata}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <AirportRow airport={item} onPress={() => onPick(item)} />}
      ListEmptyComponent={<EmptyText text={t('airportPicker.noResults')} />}
    />
  );
}

function AirportRow({ airport, onPress }: { airport: Airport; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={`${airport.city}, ${airport.name} (${airport.iata})`}
      pressScale={0.98}
      style={({ hovered, pressed }) => [
        styles.row,
        { backgroundColor: hovered || pressed ? theme.surfaceMuted : 'transparent' },
      ]}>
      <Text style={styles.flag}>{flagEmoji(airport.countryCode)}</Text>
      <View style={styles.flex}>
        <Text>{airport.city || airport.name}</Text>
        <Text variant="helper" secondary numberOfLines={1}>
          {airport.name}
        </Text>
      </View>
      <Text variant="label" secondary>
        {airport.iata}
      </Text>
    </Tappable>
  );
}

function EmptyText({ text }: { text: string }) {
  return (
    <Text secondary style={styles.empty}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, alignSelf: 'stretch', fontSize: 16, fontFamily: fontFamilyFor('400') },
  row: {
    minHeight: MIN_TOUCH + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.md,
  },
  flag: { fontSize: 20, lineHeight: 26 },
  empty: { padding: spacing.md, textAlign: 'center' },
});
