import React, { useState, useEffect, useRef, useCallback } from 'react';
import { apiClient } from '../../services/apiClient';

export interface PlaceCoords {
  lat: number;
  lon: number;
}

export interface PlaceSuggestion {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
  type?: 'locality' | 'road' | 'poi' | 'place';
  lat?: number;
  lon?: number;
}

export interface PlacesAutocompleteProps {
  id: string;
  label?: string;
  value: string;
  onChange: (address: string, coords?: PlaceCoords | null) => void;
  error?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  pinType?: 'pickup' | 'drop';
  hideLabel?: boolean;
}

function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(handler);
  }, [value, ms]);
  return debounced;
}

export const PlacesAutocomplete: React.FC<PlacesAutocompleteProps> = ({
  id,
  label,
  value,
  onChange,
  error,
  placeholder = 'Search address or landmark…',
  required,
  disabled,
  pinType = 'pickup',
  hideLabel = false,
}) => {
  const [inputValue, setInputValue] = useState(value);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef(crypto.randomUUID());
  const abortRef = useRef<AbortController | null>(null);
  const isUserTypingRef = useRef(false);

  useEffect(() => {
    // Sync from props only when value changes externally (initial mount, form reset, swap)
    if (value !== inputValue) {
      setInputValue(value || '');
      isUserTypingRef.current = false;
      setSuggestions([]);
      setIsOpen(false);
    }
  }, [value]);

  const debouncedInput = useDebounce(inputValue, 300);

  const fetchSuggestions = useCallback(
    async (query: string) => {
      const q = query.trim();
      if (!q || q.length < 3) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      abortRef.current?.abort();
      abortRef.current = new AbortController();
      setLoading(true);

      try {
        const res = await apiClient.get<{ success: boolean; data: PlaceSuggestion[] } | PlaceSuggestion[]>(
          '/geo/places/autocomplete',
          {
            input: q,
            sessiontoken: sessionTokenRef.current,
            country: 'in',
          }
        );

        let list: PlaceSuggestion[] = [];
        if (res && typeof res === 'object' && 'data' in res && Array.isArray(res.data)) {
          list = res.data;
        } else if (Array.isArray(res)) {
          list = res;
        }

        setSuggestions(list);
        setIsOpen(list.length > 0);
        setActiveIndex(-1);
      } catch (err: any) {
        if (err?.code === 'ERR_CANCELED') return;
        setSuggestions([]);
        setIsOpen(false);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    // Only search when input was changed through user typing
    if (!isUserTypingRef.current) {
      return;
    }

    const trimmed = debouncedInput.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    fetchSuggestions(trimmed);
  }, [debouncedInput, fetchSuggestions]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectSuggestion = (suggestion: PlaceSuggestion) => {
    const address = suggestion.description || suggestion.main_text;
    isUserTypingRef.current = false;
    setInputValue(address);
    setSuggestions([]);
    setIsOpen(false);
    sessionTokenRef.current = crypto.randomUUID(); // reset token after selection

    const coords =
      suggestion.lat && suggestion.lon
        ? { lat: Number(suggestion.lat), lon: Number(suggestion.lon) }
        : null;
    onChange(address, coords);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5 w-full">
      {!hideLabel && label && (
        <div className="flex items-center justify-between">
          <label htmlFor={id} className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                pinType === 'pickup' ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            <span>{label}</span>
            {required && <span className="text-error">*</span>}
          </label>
        </div>
      )}

      <div className="relative flex items-center w-full">
        <span
          className={`absolute left-3 material-symbols-outlined text-[18px] pointer-events-none ${
            pinType === 'pickup' ? 'text-emerald-500' : 'text-rose-500'
          }`}
        >
          {pinType === 'pickup' ? 'trip_origin' : 'location_on'}
        </span>

        <input
          id={id}
          type="text"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={inputValue}
          onChange={(e) => {
            const val = e.target.value;
            isUserTypingRef.current = true;
            setInputValue(val);
            onChange(val, null);
          }}
          onFocus={() => {
            if (suggestions.length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          className={`w-full h-10 pl-9 pr-10 bg-surface-container-high rounded-lg text-on-surface placeholder:text-outline font-body-sm text-body-sm transition-colors border border-border focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
            error ? 'border-error focus:border-error focus:ring-error' : ''
          }`}
        />

        <div className="absolute right-3 flex items-center pointer-events-none">
          {loading ? (
            <span className="material-symbols-outlined text-outline text-[18px] animate-spin">
              progress_activity
            </span>
          ) : inputValue ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                isUserTypingRef.current = false;
                setInputValue('');
                setSuggestions([]);
                setIsOpen(false);
                onChange('', null);
              }}
              className="pointer-events-auto text-on-surface-variant hover:text-on-surface p-0.5 rounded transition-colors"
              title="Clear address"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          ) : null}
        </div>
      </div>

      {error && <span className="font-label-sm text-label-sm text-error">{error}</span>}

      {/* Dropdown Suggestions */}
      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface-container-high border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-border/50 py-1"
        >
          {suggestions.map((suggestion, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <li
                key={suggestion.place_id || `${suggestion.description}-${idx}`}
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelectSuggestion(suggestion)}
                className={`px-3 py-2.5 cursor-pointer flex items-start gap-2.5 transition-colors ${
                  isSelected
                    ? 'bg-primary/10 text-primary'
                    : 'hover:bg-surface-container-highest text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-outline text-[18px] mt-0.5 shrink-0">
                  place
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate text-on-surface">
                    {suggestion.main_text || suggestion.description}
                  </p>
                  {suggestion.secondary_text && (
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {suggestion.secondary_text}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
