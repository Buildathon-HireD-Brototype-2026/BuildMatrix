import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Loader2, MapPin, Navigation, SearchX, Store } from 'lucide-react';
import { api } from '../../services/api';

// ─── Types ────────────────────────────────────────────────────────────────────

type SuggestionType = 'locality' | 'road' | 'poi' | 'place';

interface Suggestion {
  description: string;
  place_id: string;
  main_text: string;
  secondary_text: string;
  type: SuggestionType;
  lat?: number;
  lon?: number;
}

interface BackendResponse {
  success: true;
  data: Suggestion[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function newSessionToken(): string { return crypto.randomUUID(); }

function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

const TYPE_ICON: Record<SuggestionType, React.ElementType> = {
  locality: MapPin,
  road:     Navigation,
  poi:      Store,
  place:    Building2,
};

const TYPE_LABEL: Record<SuggestionType, string> = {
  locality: 'Area',
  road:     'Street',
  poi:      'Place',
  place:    'Location',
};

// ─── Props ────────────────────────────────────────────────────────────────────

export interface PlacesAutocompleteProps {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  onChange: (address: string, coords?: { lat: number; lon: number } | null) => void;
  error?: string;
  placeholder?: string;
  pinColor?: 'pickup' | 'drop';
  disabled?: boolean;
  country?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function PlacesAutocomplete({
  id, label, required, value, onChange, error,
  placeholder = 'Building, street, city and postal code',
  pinColor = 'pickup',
  disabled,
  country = 'in',
}: PlacesAutocompleteProps) {
  const [inputValue, setInputValue]     = useState(value);
  const [suggestions, setSuggestions]   = useState<Suggestion[]>([]);
  const [loading, setLoading]           = useState(false);
  const [fetchError, setFetchError]     = useState('');
  const [open, setOpen]                 = useState(false);
  const [activeIndex, setActiveIndex]   = useState(-1);

  const sessionTokenRef  = useRef(newSessionToken());
  const abortRef         = useRef<AbortController | null>(null);
  const containerRef     = useRef<HTMLDivElement>(null);
  const inputRef         = useRef<HTMLInputElement>(null);
  const listboxId        = `${id}-listbox`;

  // Sync when parent clears/resets the field
  useEffect(() => { setInputValue(value); }, [value]);

  const debouncedInput = useDebounce(inputValue, 500);

  // Fetch with request cancellation — stale requests never resolve
  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.trim().length < 4) {
      setSuggestions([]); setOpen(false); return;
    }

    // Cancel previous in-flight request
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setFetchError('');

    try {
      const params = new URLSearchParams({
        input: query.trim(),
        sessiontoken: sessionTokenRef.current,
        country,
      });

      const { data } = await api.get<BackendResponse>(
        `/geo/places/autocomplete?${params}`,
        { signal: abortRef.current.signal },
      );

      const results = data.data ?? [];
      setSuggestions(results);
      setOpen(results.length > 0);
      setActiveIndex(-1);
    } catch (err: any) {
      if (err?.code === 'ERR_CANCELED') return; // aborted — ignore
      if (err?.response?.status === 503 || err?.response?.status === 401) {
        setFetchError('');
      } else {
        setFetchError('Address search unavailable.');
      }
      setSuggestions([]); setOpen(false);
    } finally {
      setLoading(false);
    }
  }, [country]);

  useEffect(() => { fetchSuggestions(debouncedInput); }, [debouncedInput, fetchSuggestions]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  function handleSelect(s: Suggestion) {
    const coords = (s.lat != null && s.lon != null) ? { lat: s.lat, lon: s.lon } : null;
    onChange(s.description, coords);
    setInputValue(s.description);
    setSuggestions([]); setOpen(false); setActiveIndex(-1);
    sessionTokenRef.current = newSessionToken(); // new session after pick
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || !suggestions.length) return;
    if (e.key === 'ArrowDown')  { e.preventDefault(); setActiveIndex(i => Math.min(i + 1, suggestions.length - 1)); }
    if (e.key === 'ArrowUp')    { e.preventDefault(); setActiveIndex(i => Math.max(i - 1, -1)); }
    if (e.key === 'Enter' && activeIndex >= 0) { e.preventDefault(); handleSelect(suggestions[activeIndex]); }
    if (e.key === 'Escape')     { setOpen(false); setActiveIndex(-1); }
  }

  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="places-field" ref={containerRef}>
      <label htmlFor={id} className="places-field__label">
        {label}{required && <span className="places-field__required" aria-hidden="true"> *</span>}
      </label>

      <div className={[
        'places-field__wrap',
        error     ? 'places-field__wrap--error' : '',
        open      ? 'places-field__wrap--open'  : '',
      ].filter(Boolean).join(' ')}>

        <span className={`places-field__pin places-field__pin--${pinColor}`} aria-hidden="true">
          <MapPin size={16} strokeWidth={2} />
        </span>

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off" autoCorrect="off" spellCheck={false}
          required={required}
          disabled={disabled}
          value={inputValue}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined}
          aria-describedby={errorId}
          className="places-field__input"
          onChange={e => { setInputValue(e.target.value); onChange(e.target.value, null); }}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (suggestions.length) setOpen(true); }}
        />

        {loading && (
          <span className="places-field__status" aria-label="Searching…">
            <Loader2 size={14} className="spinner" aria-hidden="true" />
          </span>
        )}
        {!loading && fetchError && (
          <span className="places-field__status places-field__status--warn" title={fetchError}>
            <SearchX size={14} aria-hidden="true" />
          </span>
        )}
      </div>

      {/* ── Suggestions dropdown ── */}
      {open && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`Suggestions for ${label}`}
          className="places-dropdown"
        >
          {suggestions.map((s, i) => {
            const Icon = TYPE_ICON[s.type] ?? MapPin;
            return (
              <li
                key={s.place_id}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                className={`places-dropdown__item${i === activeIndex ? ' is-active' : ''}`}
                onMouseDown={e => { e.preventDefault(); handleSelect(s); }}
                onMouseEnter={() => setActiveIndex(i)}
              >
                <span className="places-dropdown__type-icon" aria-hidden="true">
                  <Icon size={13} />
                </span>
                <span className="places-dropdown__text">
                  <span className="places-dropdown__main">{s.main_text}</span>
                  {s.secondary_text && (
                    <span className="places-dropdown__sub">{s.secondary_text}</span>
                  )}
                </span>
                <span className="places-dropdown__badge">{TYPE_LABEL[s.type]}</span>
              </li>
            );
          })}
          <li className="places-dropdown__footer" aria-hidden="true">
            © OpenStreetMap contributors
          </li>
        </ul>
      )}

      {/* No results state */}
      {open && !loading && suggestions.length === 0 && inputValue.trim().length >= 4 && (
        <div className="places-dropdown places-dropdown--empty" role="status">
          <SearchX size={14} aria-hidden="true" />
          <span>No addresses found — try a different search</span>
        </div>
      )}

      {error && <p id={errorId} className="field-error" role="alert">{error}</p>}
      {!error && fetchError && <p className="field-hint">{fetchError} You can still type manually.</p>}
    </div>
  );
}
