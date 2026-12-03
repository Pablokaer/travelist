import type { HomeAirport } from '@wayfarer/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AirportSearchSheet } from './airport-search-sheet';
import { homeFromAirport, useAirport, type Airport, type AirportSearch } from './airports-api';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Text } from '@/components/text';
import { spacing } from '@/theme/colors';

type Props = {
  value: HomeAirport;
  onChange: (home: HomeAirport) => void;
  error?: string;
  search?: AirportSearch;
};

/** Which choice the open sheet makes: a new home city, or only another airport for it. */
type Picking = 'home' | 'airport' | null;

/**
 * Optional home city and the airport the traveller flies from ("When to travel?"). Picking a
 * city takes its airport; the airport can then be changed while the city stays.
 * @example <HomeAirportField value={form.home} onChange={setHome} />
 */
export function HomeAirportField({ value, onChange, error, search }: Props) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState<Picking>(null);
  const pick = (airport: Airport) => {
    const home = homeFromAirport(airport);
    onChange(picking === 'airport' && value ? { ...home, placeName: value.placeName } : home);
    setPicking(null);
  };
  return (
    <View style={styles.group}>
      <Text variant="label">{t('profile.home')}</Text>
      {value ? (
        <View style={styles.row}>
          <Chip label={value.placeName} selected onRemove={() => setPicking('home')} />
          <Button
            compact
            variant="ghost"
            label={t('airportPicker.remove')}
            onPress={() => onChange(null)}
          />
        </View>
      ) : (
        <View style={styles.row}>
          <Button
            compact
            variant="secondary"
            icon="add"
            label={t('airportPicker.choose')}
            onPress={() => setPicking('home')}
          />
        </View>
      )}
      <Text variant="helper" secondary>
        {t('profile.homeHint')}
      </Text>
      {value ? (
        <DepartureAirport
          iata={value.iata}
          search={search}
          onChange={() => setPicking('airport')}
        />
      ) : null}
      {error ? <Text variant="helper">{t(error as never, { defaultValue: error })}</Text> : null}
      <AirportSearchSheet
        title={picking === 'airport' ? t('profile.homeAirport') : t('profile.home')}
        visible={picking !== null}
        onClose={() => setPicking(null)}
        onPick={pick}
        search={search}
      />
    </View>
  );
}

type DepartureProps = { iata: string; search?: AirportSearch; onChange: () => void };

function DepartureAirport({ iata, search, onChange }: DepartureProps) {
  const { t } = useTranslation();
  const airport = useAirport(iata, search);
  const name = airport.data ? `${airport.data.name} (${iata})` : iata;
  return (
    <View style={styles.group}>
      <Text variant="label">{t('profile.homeAirport')}</Text>
      <View style={styles.row}>
        <Text style={styles.flex}>{name}</Text>
        <Button compact variant="secondary" label={t('airportPicker.change')} onPress={onChange} />
      </View>
      <Text variant="helper" secondary>
        {t('profile.homeAirportHint')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
});
