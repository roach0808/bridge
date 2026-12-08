import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import { platformNameMatches, type PlatformDTO } from '@god/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { qk } from '@/lib/queryKeys';

type PlatformOption = Pick<PlatformDTO, 'id' | 'name' | 'country' | 'priority'>;

/** "US" → 🇺🇸; nothing for a country still unconfirmed (XX). */
const flag = (cc: string) =>
  /^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '';

/**
 * A call's platform, found by typing part of its name. The expert networks are
 * listed by priority, as on the Platforms page, under a heading per priority.
 */
export function PlatformPicker({
  value,
  onChange,
  current,
  label = 'Platform',
  required,
  error,
  helperText,
  size,
}: {
  /** The chosen platform's id, or '' for none. */
  value: string;
  onChange: (platformId: string) => void;
  /** The platform already chosen, shown while the list loads. */
  current?: PlatformOption;
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  size?: 'small' | 'medium';
}) {
  const platforms = useQuery({ queryKey: qk.platforms, queryFn: api.platforms.list });
  const options: PlatformOption[] = useMemo(() => platforms.data ?? (current ? [current] : []), [platforms.data, current]);
  const selected = options.find((p) => p.id === value) ?? null;
  // The chosen platform's flag sits in the field until a search is typed over its name.
  const [typed, setTyped] = useState('');
  const showFlag = selected !== null && typed === selected.name;

  return (
    <Autocomplete
      options={options}
      loading={platforms.isLoading}
      value={selected}
      onChange={(_, p) => onChange(p?.id ?? '')}
      onInputChange={(_, text) => setTyped(text)}
      getOptionLabel={(p) => p.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      filterOptions={(opts, { inputValue }) => opts.filter((p) => platformNameMatches(p.name, inputValue))}
      groupBy={(p) => `Priority ${p.priority}`}
      autoHighlight
      noOptionsText="No platform by that name"
      renderOption={({ key, ...props }, p) => (
        <Box component="li" key={key} {...props} sx={{ gap: 1 }}>
          <Box component="span" sx={{ width: 22, flexShrink: 0, textAlign: 'center' }}>
            {flag(p.country)}
          </Box>
          <Typography variant="body2" noWrap>
            {p.name}
          </Typography>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          required={required}
          size={size}
          placeholder="Type to search"
          error={Boolean(error)}
          helperText={error ?? helperText}
          slotProps={{
            input: {
              ...params.InputProps,
              startAdornment: showFlag ? (
                <Box component="span" sx={{ pl: 0.5, lineHeight: 1 }}>
                  {flag(selected.country)}
                </Box>
              ) : null,
            },
          }}
        />
      )}
    />
  );
}
