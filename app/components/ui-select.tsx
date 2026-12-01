"use client";

/**
 * shadcn-style Select built on Radix, styled by app/ui.css (`.ui-select-*`).
 *
 * Drop-in for a native single <select>: same props and the same <option>/<optgroup> children.
 * A visually hidden native <select> stays in the DOM, so `name`, `required`, `form`, FormData and the
 * caller's `onChange(event)` keep working exactly as before (the event comes from that real element).
 */
import * as RadixSelect from "@radix-ui/react-select";
import { Flag, flagCode } from "./flags";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { Children, Fragment, forwardRef, isValidElement, useCallback, useEffect, useId, useImperativeHandle, useRef, useState, type ChangeEventHandler, type CSSProperties, type ReactElement, type ReactNode, type SelectHTMLAttributes } from "react";

type Item = { value: string; label: ReactNode; text: string; disabled?: boolean };
type Group = { label?: string; items: Item[] };

/** Radix forbids "" as an item value; map it to a sentinel internally. */
const EMPTY = "__ui_empty__";
const toInner = (value: string) => (value === "" ? EMPTY : value);
const toOuter = (value: string) => (value === EMPTY ? "" : value);

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function collect(children: ReactNode, groups: Group[], current: Group) {
  Children.forEach(children, child => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<{ children?: ReactNode; value?: string | number; disabled?: boolean; label?: string; hidden?: boolean }>;
    if (element.type === Fragment) return collect(element.props.children, groups, current);
    if (element.type === "optgroup") {
      const group: Group = { label: element.props.label, items: [] };
      groups.push(group);
      collect(element.props.children, groups, group);
      return;
    }
    if (element.type === "option") {
      if (element.props.hidden) return;
      const text = textOf(element.props.children);
      const value = element.props.value === undefined ? text : String(element.props.value);
      current.items.push({ value, label: element.props.children ?? text, text, disabled: element.props.disabled });
    }
  });
}

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "multiple" | "size"> & {
  placeholder?: string;
  /** Extra class for the trigger button. */
  triggerClassName?: string;
  /** Custom content for the closed trigger (e.g. flag + short code); the list still shows full labels. */
  renderValue?: (value: string) => ReactNode;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(props, forwarded) {
  const { children, value, defaultValue, onChange, name, required, disabled, id, className, triggerClassName, placeholder, renderValue, form, style, title, autoFocus,
    "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid, onBlur, onFocus, ...rest } = props;
  const groups: Group[] = [];
  const root: Group = { items: [] };
  groups.push(root);
  collect(children, groups, root);
  const all = groups.flatMap(group => group.items);

  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? all[0]?.value ?? ""));
  const current = controlled ? String(value ?? "") : inner;
  const native = useRef<HTMLSelectElement>(null);
  useImperativeHandle(forwarded, () => native.current as HTMLSelectElement);
  const autoId = useId();
  const triggerId = id ?? `select-${autoId}`;

  // Keep the hidden element in sync for uncontrolled use (FormData, form.reset()).
  useEffect(() => { if (!controlled && native.current && native.current.value !== inner) native.current.value = inner; }, [controlled, inner]);

  const change = useCallback((next: string) => {
    const outer = toOuter(next);
    if (!controlled) setInner(outer);
    const element = native.current;
    if (!element) return;
    // Set the real element's value and fire a bubbling change event so React onChange handlers
    // (on this select and on enclosing forms) receive a genuine event.
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
    setter?.call(element, outer);
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, [controlled]);

  const selected = all.find(item => item.value === current);
  // Language pickers get flags automatically (every real option is a language code).
  const real = all.filter(item => item.value !== "");
  const flags = real.length > 1 && real.every(item => flagCode(item.value));
  const withFlag = (item: Item | undefined, label: ReactNode) => flags && item && flagCode(item.value) ? <span className="ui-select-flagged"><Flag code={item.value} />{label}</span> : label;
  const showPlaceholder = !selected || (selected.value === "" && !!placeholder);
  return <span className={`ui-select ${className ?? ""}`.trim()} style={style as CSSProperties}>
    <RadixSelect.Root value={toInner(current)} onValueChange={change} disabled={disabled}>
      <RadixSelect.Trigger id={triggerId} className={`ui-select-trigger ${triggerClassName ?? ""}`.trim()} aria-label={ariaLabel} aria-labelledby={ariaLabelledby} aria-describedby={ariaDescribedby}
        aria-invalid={ariaInvalid} aria-required={required || undefined} title={title} autoFocus={autoFocus}
        onBlur={onBlur as never} onFocus={onFocus as never}>
        <span className={`ui-select-value ${showPlaceholder ? "is-placeholder" : ""}`}>{renderValue ? renderValue(current) : showPlaceholder && placeholder ? placeholder : withFlag(selected, selected?.label ?? placeholder ?? "")}</span>
        <RadixSelect.Icon className="ui-select-icon"><ChevronDown size={16} aria-hidden="true" /></RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className="ui-select-content" position="popper" sideOffset={6} collisionPadding={12}>
          <RadixSelect.ScrollUpButton className="ui-select-scroll"><ChevronUp size={14} /></RadixSelect.ScrollUpButton>
          <RadixSelect.Viewport className="ui-select-viewport">
            {groups.map((group, index) => group.items.length ? <RadixSelect.Group key={index}>
              {group.label && <RadixSelect.Label className="ui-select-label">{group.label}</RadixSelect.Label>}
              {group.items.map(item => <RadixSelect.Item key={item.value} value={toInner(item.value)} disabled={item.disabled} className="ui-select-item" textValue={item.text}>
                <RadixSelect.ItemText>{withFlag(item, item.label)}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="ui-select-check"><Check size={15} aria-hidden="true" /></RadixSelect.ItemIndicator>
              </RadixSelect.Item>)}
            </RadixSelect.Group> : null)}
          </RadixSelect.Viewport>
          <RadixSelect.ScrollDownButton className="ui-select-scroll"><ChevronDown size={14} /></RadixSelect.ScrollDownButton>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
    <select ref={native} className="ui-select-native" tabIndex={-1} aria-hidden="true" name={name} required={required} disabled={disabled} form={form}
      {...(controlled ? { value: current } : { defaultValue: inner })} onChange={onChange as ChangeEventHandler<HTMLSelectElement>} {...rest}>
      {all.map(item => <option key={item.value} value={item.value} disabled={item.disabled}>{item.text}</option>)}
    </select>
  </span>;
});
