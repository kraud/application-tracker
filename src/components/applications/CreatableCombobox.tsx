"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Plus, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CreatableComboboxItem {
  id: string;
  label: string;
}

export interface CreatableComboboxProps<
  T extends CreatableComboboxItem = CreatableComboboxItem,
> {
  multiple?: boolean;
  creatable?: boolean;
  items: T[];
  value: T | T[] | null;
  onValueChange: (value: T | T[] | null) => void;
  onCreateItem?: (label: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  id?: string;
  emptyText?: string;
}

// Internal type: an item view may carry a `creatable` marker injected in itemsForView.
type CreatableViewItem<T extends CreatableComboboxItem> = T & {
  creatable?: string;
};

function isCreatableViewItem<T extends CreatableComboboxItem>(
  item: CreatableViewItem<T>,
): item is CreatableViewItem<T> & { creatable: string } {
  return typeof item.creatable === "string" && item.creatable !== "";
}

const inputGroupClasses =
  "flex min-h-9 w-full flex-wrap items-center gap-1 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-within:ring-3 focus-within:ring-ring/50 focus-within:border-ring has-[input:disabled]:opacity-50 dark:bg-input/30";

const inputClasses =
  "h-7 min-w-12 flex-1 border-0 bg-transparent p-0 text-sm outline-none placeholder:text-muted-foreground";

const popupClasses =
  "z-50 max-h-(--available-height) w-(--anchor-width) min-w-36 overflow-y-auto rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10";

const itemClasses =
  "relative flex w-full items-center gap-1.5 rounded-md py-1.5 pr-8 pl-2 text-sm outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground";

const chipClasses =
  "inline-flex items-center gap-1 rounded-md bg-secondary text-secondary-foreground px-1.5 py-0.5 text-xs";

const chipRemoveClasses =
  "inline-flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground";

const emptyClasses = "px-2 py-4 text-center text-sm text-muted-foreground";

export function CreatableCombobox<
  T extends CreatableComboboxItem = CreatableComboboxItem,
>({
  multiple = false,
  creatable = true,
  items,
  value,
  onValueChange,
  onCreateItem,
  placeholder,
  className,
  inputClassName,
  id,
  emptyText = "No results found.",
}: CreatableComboboxProps<T>) {
  const [query, setQuery] = useState("");
  const highlightedItemRef = useRef<CreatableViewItem<T> | undefined>(undefined);

  // Sync query from externally-set value (single only) so opening the
  // sheet on an existing application shows the company.
  /* eslint-disable react-hooks/set-state-in-effect -- syncing external value to internal input state */
  useEffect(() => {
    if (multiple) return;
    // value is T | null when single
    const v = value as T | null;
    setQuery(v?.label ?? "");
  }, [value, multiple]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const trimmed = query.trim();
  const lowered = trimmed.toLocaleLowerCase();
  const exactExists = items.some(
    (i) => i.label.trim().toLocaleLowerCase() === lowered,
  );

  const itemsForView: CreatableViewItem<T>[] = useMemo(() => {
    if (creatable && trimmed !== "" && !exactExists) {
      const creatableItem: CreatableViewItem<T> = {
        id: `create:${lowered}`,
        label: `Create "${trimmed}"`,
        creatable: trimmed,
      } as CreatableViewItem<T>;
      return [...items, creatableItem];
    }
    // items are T which is assignable to CreatableViewItem<T>
    return items;
  }, [items, creatable, trimmed, lowered, exactExists]);

  const handleValueChange = useCallback(
    (next: unknown) => {
      if (multiple) {
        // next is the new selection array from the combobox; items may include creatable views
        const arr = (next ?? []) as CreatableViewItem<T>[];
        const creatableItem = arr.find(isCreatableViewItem);
        if (creatableItem) {
          onCreateItem?.(creatableItem.creatable);
          setQuery("");
          return;
        }
        // Filter out any creatable view items (shouldn't be present, but defensive)
        const regularItems = arr.filter(
          (i) => !isCreatableViewItem(i),
        );
        onValueChange(regularItems as T[]);
        setQuery("");
      } else {
        // next is a single selected item (or null)
        const item = next as CreatableViewItem<T> | null;
        if (item && isCreatableViewItem(item)) {
          onCreateItem?.(item.creatable);
          setQuery(item.creatable);
          return;
        }
        onValueChange(item as T | null);
        setQuery(item?.label ?? "");
      }
    },
    [multiple, onCreateItem, onValueChange],
  );

  const handleInputKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (
        event.key === "Enter" &&
        !highlightedItemRef.current &&
        creatable &&
        trimmed !== ""
      ) {
        const existing = items.find(
          (i) => i.label.trim().toLocaleLowerCase() === lowered,
        );
        if (existing) {
          if (multiple) {
            const selected = (value as T[]) ?? [];
            if (!selected.some((s) => s.id === existing.id)) {
              onValueChange([...selected, existing]);
            }
          } else {
            onValueChange(existing);
            setQuery(existing.label);
          }
          setQuery(multiple ? "" : existing.label);
        } else {
          onCreateItem?.(trimmed);
          if (!multiple) {
            setQuery(trimmed);
          } else {
            setQuery("");
          }
        }
      }
    },
    [
      creatable, trimmed, lowered, items, multiple,
      value, onValueChange, onCreateItem,
    ],
  );

  const handleInputBlur = useCallback(() => {
    if (!creatable) return;
    if (highlightedItemRef.current) return;
    if (trimmed === "") return;

    const existing = items.find(
      (i) => i.label.trim().toLocaleLowerCase() === lowered,
    );
    if (existing) {
      if (multiple) {
        const selected = (value as T[]) ?? [];
        if (!selected.some((s) => s.id === existing.id)) {
          onValueChange([...selected, existing]);
        }
      } else {
        onValueChange(existing);
        setQuery(existing.label);
      }
      setQuery(multiple ? "" : existing.label);
    } else {
      onCreateItem?.(trimmed);
      if (!multiple) {
        setQuery(trimmed);
      } else {
        setQuery("");
      }
    }
  }, [
    creatable, trimmed, lowered, items, multiple,
    value, onValueChange, onCreateItem,
  ]);

  const mergedInputGroupClasses = cn(inputGroupClasses, inputClassName);

  // The multiple-mode value cast: when multiple is true, value is T[]
  const selectedArr = (multiple ? (value as T[]) : []) as T[];

  return (
    <div className={className}>
      <Combobox.Root
        multiple={multiple}
        items={itemsForView}
        value={value}
        onValueChange={handleValueChange}
        inputValue={query}
        onInputValueChange={setQuery}
        onItemHighlighted={(item) => {
          highlightedItemRef.current = item as CreatableViewItem<T> | undefined;
        }}
        itemToStringLabel={(i) => (i as CreatableViewItem<T>).label}
      >
        <Combobox.InputGroup className={mergedInputGroupClasses}>
          {multiple ? (
            <Combobox.Chips className="flex w-full flex-wrap items-center gap-1">
              <Combobox.Value>
                {(selArr: CreatableViewItem<T>[]) =>
                  selArr.map((it) => (
                    <Combobox.Chip
                      key={it.id}
                      className={chipClasses}
                      aria-label={it.label}
                    >
                      <span className="max-w-[140px] truncate" title={it.label}>
                        {it.label}
                      </span>
                      <Combobox.ChipRemove
                        className={chipRemoveClasses}
                        aria-label={`Remove ${it.label}`}
                      >
                        <X className="size-3" />
                      </Combobox.ChipRemove>
                    </Combobox.Chip>
                  ))
                }
              </Combobox.Value>
              <Combobox.Input
                id={id}
                className={inputClasses}
                onKeyDown={handleInputKeyDown}
                onBlur={handleInputBlur}
                placeholder={
                  selectedArr.length > 0 ? "" : placeholder
                }
              />
            </Combobox.Chips>
          ) : (
            <Combobox.Input
              id={id}
              className={inputClasses}
              onKeyDown={handleInputKeyDown}
              onBlur={handleInputBlur}
              placeholder={placeholder}
            />
          )}
        </Combobox.InputGroup>

        <Combobox.Portal>
          <Combobox.Positioner className="z-50" sideOffset={4}>
            <Combobox.Popup className={popupClasses}>
              <Combobox.Empty>
                <div className={emptyClasses}>{emptyText}</div>
              </Combobox.Empty>
              <Combobox.List>
                {(item: CreatableViewItem<T>) =>
                  isCreatableViewItem(item) ? (
                    <Combobox.Item
                      key={item.id}
                      value={item}
                      className={itemClasses}
                    >
                      <span className="flex size-4 items-center justify-center">
                        <Plus className="size-3.5" />
                      </span>
                      <span>
                        Create &quot;{item.creatable}&quot;
                      </span>
                    </Combobox.Item>
                  ) : (
                    <Combobox.Item
                      key={item.id}
                      value={item}
                      className={itemClasses}
                    >
                      <Combobox.ItemIndicator>
                        <Check className="size-3.5" />
                      </Combobox.ItemIndicator>
                      <span>{item.label}</span>
                    </Combobox.Item>
                  )
                }
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  );
}
