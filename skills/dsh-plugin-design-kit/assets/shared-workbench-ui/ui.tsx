/**
 * No996 Workbench shared UI layer v3 — 记忆 / 知识库 plugin-owned surfaces.
 *
 * Official DSH primitives remain the foundation for icons, Tooltip, Modal,
 * MarkdownText, ImageLightbox and the host tokens. This file adds the
 * workbench-owned layout and form vocabulary the host does not ship:
 * PageShell/PageHeader, custom Select (no native select element), SearchField,
 * Input/TextArea, buttons, menus, side sheet, stats strip, nav rows and
 * consistent empty/loading/banner states.
 *
 * Everything that can open a popup, menu or sheet is portaled under a
 * `.wb-ui` wrapper so the shared CSS variables work outside the panel root.
 */
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import {
  IconCheckOutlineRegular,
  IconChevronDownOutlineRegular,
  IconChevronLeftOutlineRegular,
  IconChevronRightOutlineRegular,
  IconCloseOutlineRegular,
  IconInfoOutlineRegular,
  IconSearchOutlineRegular,
  IconWarningOutlineRegular,
  Modal,
  Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives'
import sharedCss from './tokens.css'

export const SHARED_CSS = sharedCss

/**
 * Keep exactly one copy of the shared stylesheet in the document, injected
 * before every plugin-specific stylesheet. Multiple workbench plugins inject
 * their own CSS at mount time; if each one also injected its own copy of
 * SHARED_CSS, the last plugin's copy would override earlier plugins' rules
 * whenever specificity ties (for example `.wb-pressable { padding: 0 }`
 * overriding `.nwm-row { padding: ... }`). Acquire the shared sheet once,
 * append the plugin stylesheet after it, and release on cleanup.
 *
 * Ref counting lives on the DOM node so it works across separately bundled
 * copies of this module (one per plugin bundle).
 */
export function acquireSharedStyle(): () => void {
  if (typeof document === 'undefined') return () => {}
  const selector = 'style[data-workbench-ui-shared]'
  let style = document.querySelector<HTMLStyleElement>(selector)
  if (!style) {
    style = document.createElement('style')
    style.setAttribute('data-workbench-ui-shared', '')
    style.setAttribute('data-plugin', 'shared-workbench-ui')
    style.textContent = sharedCss
    document.head.appendChild(style)
  }
  const refs = Number(style.getAttribute('data-refs') ?? '0') + 1
  style.setAttribute('data-refs', String(refs))
  let released = false
  return () => {
    if (released) return
    released = true
    const current = document.querySelector<HTMLStyleElement>(selector)
    if (!current) return
    const next = Math.max(0, Number(current.getAttribute('data-refs') ?? '1') - 1)
    if (next <= 0) current.remove()
    else current.setAttribute('data-refs', String(next))
  }
}

export type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger'
export type DataAttrs = Record<string, string | number | boolean | undefined>

/* ------------------------------- page shell ------------------------------ */

export function PageShell({
  fill = false,
  className = '',
  children,
  ...rest
}: {
  fill?: boolean
  className?: string
  children: ReactNode
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`wb-page wb-ui ${fill ? 'wb-page--fill' : ''} ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}

export type HeaderTab = {
  key: string
  label: ReactNode
  count?: ReactNode
  hot?: boolean
  data?: DataAttrs
}

export function PageHeader({
  title,
  titleId,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel = '页面导航',
  actions,
  back,
  className = '',
  data,
}: {
  title: ReactNode
  titleId?: string
  tabs?: readonly HeaderTab[]
  activeTab?: string
  onTabChange?: (key: string) => void
  tabsLabel?: string
  actions?: ReactNode
  back?: { label: string; onClick: () => void; data?: DataAttrs }
  className?: string
  data?: DataAttrs
}) {
  return (
    <header className={`wb-topbar ${className}`.trim()} {...data}>
      <div className="wb-topbar__row">
        {back ? (
          <IconButton
            label={back.label}
            icon={<IconChevronLeftOutlineRegular size={18} />}
            className="wb-topbar__back wb-btn--sm"
            onClick={back.onClick}
            {...(back.data ?? {})}
          />
        ) : null}
        <h1 className="wb-topbar__title" id={titleId}>{title}</h1>
        {tabs && tabs.length > 0 ? (
          <div className="wb-topbar__tabs" role="tablist" aria-label={tabsLabel}>
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={tab.key === activeTab}
                tabIndex={tab.key === activeTab ? 0 : -1}
                className={`wb-topbar__tab ${tab.key === activeTab ? 'is-active' : ''}`.trim()}
                onClick={() => { if (tab.key !== activeTab) onTabChange?.(tab.key) }}
                {...(tab.data ?? {})}
              >
                {tab.label}
                {tab.count !== undefined && tab.count !== null ? (
                  <span className={`wb-tab__count ${tab.hot ? 'is-hot' : ''}`.trim()}>{tab.count}</span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}
        {actions ? <div className="wb-topbar__actions">{actions}</div> : null}
      </div>
    </header>
  )
}

export function PageBody({
  fill = false,
  className = '',
  children,
  ...rest
}: {
  fill?: boolean
  className?: string
  children: ReactNode
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`wb-page__body ${fill ? 'wb-page__body--fill' : ''} ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}

/* --------------------------------- buttons ------------------------------- */

type WbButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger' | 'danger-ghost'
type WbButtonSize = 'md' | 'sm' | 'lg'

export type WbButtonProps = {
  variant?: WbButtonVariant
  size?: WbButtonSize
  icon?: ReactNode
  loading?: boolean
} & ButtonHTMLAttributes<HTMLButtonElement>

export const Button = forwardRef<HTMLButtonElement, WbButtonProps>(function Button({
  variant = 'ghost',
  size = 'md',
  icon,
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}: WbButtonProps, ref) {
  const iconOnly = (children === undefined || children === null) && icon !== undefined
  const classes = [
    'wb-btn',
    `wb-btn--${variant}`,
    size === 'md' ? '' : `wb-btn--${size}`,
    iconOnly ? 'wb-btn--icon' : '',
    className,
  ].filter(Boolean).join(' ')
  return (
    <button ref={ref} type="button" className={classes} disabled={disabled || loading} {...rest}>
      {loading ? <span className="wb-spinner" aria-hidden="true" /> : icon ? <span className="wb-btn__icon" aria-hidden="true">{icon}</span> : null}
      {children !== undefined && children !== null ? <span className="wb-btn__label">{children}</span> : null}
    </button>
  )
})

export const IconButton = forwardRef<HTMLButtonElement, {
  label: string
  icon: ReactNode
  variant?: WbButtonVariant
  size?: WbButtonSize
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right'
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>>(function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  className = '',
  tooltipSide = 'bottom',
  ...rest
}, ref) {
  const button = (
    <Button
      ref={ref}
      variant={variant}
      size={size}
      icon={icon}
      aria-label={label}
      className={`wb-icon-btn ${className}`.trim()}
      {...rest}
    />
  )
  return <Tooltip label={label} side={tooltipSide} portal>{button}</Tooltip>
})

/** Low-level semantic button used for clickable list/tree rows (no native <button> in pages). */
export const Pressable = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function Pressable({
  className = '',
  type = 'button',
  ...rest
}, ref) {
  return <button ref={ref} type={type} className={`wb-pressable ${className}`.trim()} {...rest} />
})

/* --------------------------------- toggles ------------------------------- */

export type SegmentedOption<T extends string> = {
  value: T
  label: ReactNode
  disabled?: boolean
  title?: string
  data?: DataAttrs
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'md',
  disabled = false,
  className = '',
}: {
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
  ariaLabel: string
  size?: 'md' | 'sm'
  disabled?: boolean
  className?: string
}) {
  return (
    <div className={`wb-seg ${size === 'sm' ? 'wb-seg--sm' : ''} ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          disabled={disabled || option.disabled}
          title={option.title}
          className={`wb-seg__item ${option.value === value ? 'is-active' : ''}`.trim()}
          onClick={() => { if (option.value !== value) onChange(option.value) }}
          {...(option.data ?? {})}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------ search/input ----------------------------- */

function useFieldId(id?: string) {
  const auto = useId()
  return id ?? auto
}

export const SearchField = forwardRef<HTMLInputElement, {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel: string
  inputData?: DataAttrs
  className?: string
  inputClassName?: string
  disabled?: boolean
  onSubmit?: () => void
  allowClear?: boolean
  clearLabel?: string
  autoFocus?: boolean
  size?: 'md' | 'sm'
  fullWidth?: boolean
}>(function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  inputData,
  className = '',
  inputClassName = '',
  disabled = false,
  onSubmit,
  allowClear = true,
  clearLabel = '清除搜索',
  autoFocus = false,
  size = 'md',
  fullWidth = false,
}, ref) {
  return (
    <div className={`wb-search ${size === 'sm' ? 'wb-search--sm' : ''} ${fullWidth ? 'wb-search--full' : ''} ${className}`.trim()}>
      <IconSearchOutlineRegular size={16} className="wb-search__icon" aria-hidden="true" />
      <input
        ref={ref}
        className={`wb-search__input ${inputClassName}`.trim()}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && onSubmit) {
            event.preventDefault()
            onSubmit()
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        disabled={disabled}
        autoFocus={autoFocus}
        spellCheck={false}
        {...(inputData ?? {})}
      />
      {allowClear && value ? (
        <button type="button" className="wb-search__clear" aria-label={clearLabel} onClick={() => onChange('')}>
          <IconCloseOutlineRegular size={13} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
})

export type WbInputProps = {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  icon?: ReactNode
  containerClassName?: string
} & InputHTMLAttributes<HTMLInputElement>

export const Input = forwardRef<HTMLInputElement, WbInputProps>(function Input({
  label,
  hint,
  error,
  icon,
  id,
  className = '',
  containerClassName = '',
  ...rest
}, ref) {
  const inputId = useFieldId(id)
  return (
    <div className={`wb-field ${error ? 'has-error' : ''} ${containerClassName}`.trim()}>
      {label ? <label className="wb-field__label" htmlFor={inputId}>{label}</label> : null}
      <div className={`wb-input ${className}`.trim()}>
        {icon ? <span className="wb-input__icon" aria-hidden="true">{icon}</span> : null}
        <input ref={ref} id={inputId} className="wb-input__el" {...rest} />
      </div>
      {hint ? <p className="wb-field__hint">{hint}</p> : null}
      {error ? <p className="wb-field__error" role="alert">{error}</p> : null}
    </div>
  )
})

export type WbTextAreaProps = {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  containerClassName?: string
  textareaClassName?: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>

export const TextArea = forwardRef<HTMLTextAreaElement, WbTextAreaProps>(function TextArea({
  label,
  hint,
  error,
  id,
  className = '',
  containerClassName = '',
  textareaClassName = '',
  ...rest
}, ref) {
  const inputId = useFieldId(id)
  return (
    <div className={`wb-field ${error ? 'has-error' : ''} ${containerClassName}`.trim()}>
      {label ? <label className="wb-field__label" htmlFor={inputId}>{label}</label> : null}
      <div className={`wb-textarea ${className}`.trim()}>
        <textarea ref={ref} id={inputId} className={textareaClassName || undefined} {...rest} />
      </div>
      {hint ? <p className="wb-field__hint">{hint}</p> : null}
      {error ? <p className="wb-field__error" role="alert">{error}</p> : null}
    </div>
  )
})

/* --------------------------------- select -------------------------------- */

export type SelectOption = { value: string; label: string; disabled?: boolean }

function popupPosition(trigger: HTMLElement, width: number, align: 'start' | 'end', matchWidth: boolean, minWidth: number): CSSProperties {
  const rect = trigger.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const resolvedWidth = Math.min(Math.max(matchWidth ? rect.width : Math.max(rect.width, minWidth), minWidth), vw - 16)
  let left = align === 'end' ? rect.right - resolvedWidth : rect.left
  left = Math.max(8, Math.min(left, Math.max(8, vw - resolvedWidth - 8)))
  const spaceBelow = vh - rect.bottom - 8
  const spaceAbove = rect.top - 8
  const openUp = spaceBelow < 200 && spaceAbove > spaceBelow
  const maxHeight = Math.max(120, Math.min(300, openUp ? spaceAbove : spaceBelow))
  return openUp
    ? { left, width: resolvedWidth, maxHeight, top: 'auto', bottom: vh - rect.top + 6 }
    : { left, width: resolvedWidth, maxHeight, top: rect.bottom + 6, bottom: 'auto' }
}

export function Select({
  value,
  options,
  onChange,
  ariaLabel,
  label,
  placeholder = '请选择',
  disabled = false,
  variant = 'toolbar',
  size = 'md',
  align = 'start',
  hint,
  error,
  className = '',
  triggerClassName = '',
  triggerData,
  menuData,
  optionData,
  minMenuWidth = 176,
  id,
}: {
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  ariaLabel: string
  label?: ReactNode
  placeholder?: string
  disabled?: boolean
  variant?: 'toolbar' | 'field'
  size?: 'md' | 'sm'
  align?: 'start' | 'end'
  hint?: ReactNode
  error?: ReactNode
  className?: string
  triggerClassName?: string
  triggerData?: DataAttrs
  menuData?: DataAttrs
  optionData?: (option: SelectOption, index: number) => DataAttrs
  minMenuWidth?: number
  id?: string
}) {
  const autoId = useId()
  const uid = id ?? autoId
  const labelId = `${uid}-label`
  const menuId = `${uid}-listbox`
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({})
  const optionsList = useMemo(() => options, [options])
  const selectedIndex = optionsList.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? optionsList[selectedIndex] : null
  const [activeIndex, setActiveIndex] = useState(-1)
  const enabledIndexes = useMemo(
    () => optionsList.map((option, index) => (option.disabled ? -1 : index)).filter((index) => index >= 0),
    [optionsList],
  )
  const typeaheadRef = useRef('')
  const typeaheadTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const reposition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    setMenuStyle(popupPosition(trigger, trigger.getBoundingClientRect().width, align, true, minMenuWidth))
  }, [align, minMenuWidth])

  const close = useCallback((focusTrigger = false) => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return undefined
    reposition()
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && (triggerRef.current?.contains(target) || menuRef.current?.contains(target))) return
      setOpen(false)
    }
    const onUpdate = () => reposition()
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', onUpdate)
    window.addEventListener('scroll', onUpdate, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('resize', onUpdate)
      window.removeEventListener('scroll', onUpdate, true)
    }
  }, [open, reposition])

  useEffect(() => {
    if (disabled && open) setOpen(false)
  }, [disabled, open])

  useEffect(() => {
    if (!open || activeIndex < 0) return
    const node = menuRef.current?.querySelector(`[data-index="${activeIndex}"]`) as HTMLElement | null
    node?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  const initialActive = () => {
    if (selectedIndex >= 0 && !optionsList[selectedIndex]?.disabled) return selectedIndex
    return enabledIndexes[0] ?? -1
  }

  const openMenu = () => {
    if (disabled) return
    setActiveIndex(initialActive())
    reposition()
    setOpen(true)
  }

  const moveActive = (step: 1 | -1) => {
    if (enabledIndexes.length === 0) return
    const currentPos = enabledIndexes.indexOf(activeIndex)
    const nextPos = currentPos < 0
      ? (step > 0 ? 0 : enabledIndexes.length - 1)
      : (currentPos + step + enabledIndexes.length) % enabledIndexes.length
    setActiveIndex(enabledIndexes[nextPos] ?? -1)
  }

  const choose = (index: number) => {
    const option = optionsList[index]
    if (!option || option.disabled) return
    if (option.value !== value) onChange(option.value)
    close(true)
  }

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      if (!open) openMenu()
      else moveActive(key === 'ArrowDown' ? 1 : -1)
      return
    }
    if (key === 'Home' || key === 'End') {
      if (!open) return
      event.preventDefault()
      const next = key === 'Home' ? enabledIndexes[0] : enabledIndexes[enabledIndexes.length - 1]
      if (next !== undefined) setActiveIndex(next)
      return
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (!open) openMenu()
      else if (activeIndex >= 0) choose(activeIndex)
      return
    }
    if (key === 'Escape') {
      if (open) {
        event.preventDefault()
        event.stopPropagation()
        close(true)
      }
      return
    }
    if (key === 'Tab') {
      if (open) setOpen(false)
      return
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typeaheadRef.current += key.toLowerCase()
      if (typeaheadTimer.current) clearTimeout(typeaheadTimer.current)
      typeaheadTimer.current = setTimeout(() => { typeaheadRef.current = '' }, 600)
      const match = enabledIndexes.find((index) => optionsList[index].label.toLowerCase().startsWith(typeaheadRef.current))
      if (match !== undefined) {
        if (!open) {
          setActiveIndex(match)
          reposition()
          setOpen(true)
        } else {
          setActiveIndex(match)
        }
      }
    }
  }

  const trigger = (
    <button
      ref={triggerRef}
      id={uid}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      aria-activedescendant={open && activeIndex >= 0 ? `${uid}-opt-${activeIndex}` : undefined}
      aria-label={variant === 'field' && label ? undefined : ariaLabel}
      aria-labelledby={variant === 'field' && label ? labelId : undefined}
      className={[
        'wb-select',
        variant === 'field' ? 'wb-select--field' : '',
        size === 'sm' ? 'wb-select--sm' : '',
        selected ? '' : 'wb-select--placeholder',
        triggerClassName,
      ].filter(Boolean).join(' ')}
      disabled={disabled}
      onClick={() => { if (open) close(true); else openMenu() }}
      onKeyDown={onTriggerKeyDown}
      {...(triggerData ?? {})}
    >
      {variant !== 'field' && label ? <span className="wb-select__label">{label}</span> : null}
      <span className="wb-select__value">{selected ? selected.label : placeholder}</span>
      <IconChevronDownOutlineRegular size={14} className="wb-select__chevron" aria-hidden="true" />
    </button>
  )

  const field = variant === 'field' ? (
    <div className={`wb-field ${error ? 'has-error' : ''} ${className}`.trim()}>
      {label ? <span className="wb-field__label" id={labelId}>{label}</span> : null}
      <div className="wb-select-wrap wb-select-wrap--field">{trigger}</div>
      {hint ? <p className="wb-field__hint">{hint}</p> : null}
      {error ? <p className="wb-field__error" role="alert">{error}</p> : null}
    </div>
  ) : (
    <div className={`wb-select-wrap ${className}`.trim()}>{trigger}</div>
  )

  return (
    <>
      {field}
      {open ? createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="listbox"
          aria-label={ariaLabel}
          className="wb-ui wb-select__menu"
          style={menuStyle}
          {...(menuData ?? {})}
        >
          {optionsList.map((option, index) => {
            const isSelected = option.value === value
            const isActive = index === activeIndex
            return (
              <button
                key={option.value}
                id={`${uid}-opt-${index}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                data-index={index}
                data-wb-option={option.value}
                className={`wb-select__option ${isActive ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}`.trim()}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => { if (!option.disabled) setActiveIndex(index) }}
                onClick={() => choose(index)}
                {...(optionData ? optionData(option, index) : {})}
              >
                <span className="wb-select__option-label">{option.label}</span>
                {isSelected ? <IconCheckOutlineRegular size={14} className="wb-select__option-check" aria-hidden="true" /> : null}
              </button>
            )
          })}
        </div>,
        document.body,
      ) : null}
    </>
  )
}

/* ---------------------------------- menu --------------------------------- */

export type MenuItemDef = {
  key: string
  label: ReactNode
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
  data?: DataAttrs
}

export function MenuButton({
  items,
  icon,
  label,
  variant = 'ghost',
  size = 'md',
  tooltip,
  triggerData,
  menuData,
  align = 'end',
  menuWidth = 208,
  className = '',
}: {
  items: readonly MenuItemDef[]
  icon?: ReactNode
  label?: ReactNode
  variant?: WbButtonVariant
  size?: WbButtonSize
  tooltip?: string
  triggerData?: DataAttrs
  menuData?: DataAttrs
  align?: 'start' | 'end'
  menuWidth?: number
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [style, setStyle] = useState<CSSProperties>({})
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const reposition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const width = Math.min(menuWidth, vw - 16)
    let left = align === 'end' ? rect.right - width : rect.left
    left = Math.max(8, Math.min(left, Math.max(8, vw - width - 8)))
    const spaceBelow = vh - rect.bottom - 8
    const spaceAbove = rect.top - 8
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow
    const maxHeight = Math.max(120, Math.min(300, openUp ? spaceAbove : spaceBelow))
    setStyle(openUp
      ? { left, width, maxHeight, top: 'auto', bottom: vh - rect.top + 6 }
      : { left, width, maxHeight, top: rect.bottom + 6, bottom: 'auto' })
  }, [align, menuWidth])

  const close = useCallback((focusTrigger = false) => {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return undefined
    reposition()
    const onUpdate = () => reposition()
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && (triggerRef.current?.contains(target) || menuRef.current?.contains(target))) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('resize', onUpdate)
    window.addEventListener('scroll', onUpdate, true)
    const focusTimer = setTimeout(() => {
      const first = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')
      first?.focus()
    }, 0)
    return () => {
      clearTimeout(focusTimer)
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('resize', onUpdate)
      window.removeEventListener('scroll', onUpdate, true)
    }
  }, [open, reposition])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close(true)
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
      const nodes = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])
      if (nodes.length === 0) return
      event.preventDefault()
      const current = nodes.indexOf(document.activeElement as HTMLElement)
      let next = 0
      if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % nodes.length
      else if (event.key === 'ArrowUp') next = current < 0 ? nodes.length - 1 : (current - 1 + nodes.length) % nodes.length
      else if (event.key === 'Home') next = 0
      else next = nodes.length - 1
      nodes[next]?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, close])

  const toggle = () => {
    if (open) { close(true); return }
    setOpen(true)
  }

  const trigger = (
    <Button
      ref={triggerRef}
      variant={variant}
      size={size}
      icon={icon}
      className={`${label === undefined || label === null ? '' : ''} ${className}`.trim()}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      aria-label={label === undefined || label === null ? (tooltip ?? '更多操作') : undefined}
      onClick={toggle}
      {...(triggerData ?? {})}
    >
      {label}
    </Button>
  )

  return (
    <>
      {label === undefined || label === null
        ? <Tooltip label={tooltip ?? '更多操作'} side="bottom" portal>{trigger}</Tooltip>
        : trigger}
      {open ? createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={tooltip ?? '操作菜单'}
          className="wb-ui wb-menu"
          style={style}
          {...(menuData ?? {})}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={`wb-menu__item ${item.danger ? 'danger' : ''}`.trim()}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              {...(item.data ?? {})}
            >
              {item.icon ? <span className="wb-menu__item-icon" aria-hidden="true">{item.icon}</span> : null}
              <span className="wb-menu__item-label">{item.label}</span>
            </button>
          ))}
        </div>,
        document.body,
      ) : null}
    </>
  )
}

/* -------------------------- stats / overview rows ------------------------- */

export type StatItem = {
  key: string
  value: ReactNode
  label: ReactNode
  hint?: ReactNode
  onClick?: () => void
  data?: DataAttrs
}

export function StatsStrip({ items, className = '' }: { items: readonly StatItem[]; className?: string }) {
  return (
    <div className={`wb-stats ${className}`.trim()}>
      {items.map((item) => {
        const content = (
          <>
            <span className="wb-stat__value">{item.value}</span>
            <span className="wb-stat__label">{item.label}</span>
            {item.hint ? <span className="wb-stat__hint">{item.hint}</span> : null}
          </>
        )
        return item.onClick ? (
          <button key={item.key} type="button" className="wb-stat" onClick={item.onClick} {...(item.data ?? {})}>
            {content}
          </button>
        ) : (
          <div key={item.key} className="wb-stat" {...(item.data ?? {})}>{content}</div>
        )
      })}
    </div>
  )
}

export function NavRow({
  icon,
  title,
  hint,
  count,
  onClick,
  data,
  className = '',
}: {
  icon: ReactNode
  title: ReactNode
  hint?: ReactNode
  count?: ReactNode
  onClick?: () => void
  data?: DataAttrs
  className?: string
}) {
  const content = (
    <>
      <span className="wb-navrow__icon" aria-hidden="true">{icon}</span>
      <span className="wb-navrow__main">
        <span className="wb-navrow__title">{title}</span>
        {hint ? <span className="wb-navrow__hint">{hint}</span> : null}
      </span>
      <span className="wb-navrow__count">{count !== undefined && count !== null ? count : ''}</span>
      <span className="wb-navrow__chevron" aria-hidden="true"><IconChevronRightOutlineRegular size={16} /></span>
    </>
  )
  return onClick ? (
    <button type="button" className={`wb-navrow ${className}`.trim()} onClick={onClick} {...(data ?? {})}>{content}</button>
  ) : (
    <div className={`wb-navrow ${className}`.trim()} {...(data ?? {})}>{content}</div>
  )
}

/* --------------------------------- overlays ------------------------------ */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeLabel = '关闭',
  className = '',
  bodyClassName = '',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  closeLabel?: string
  className?: string
  bodyClassName?: string
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      closeLabel={closeLabel}
      className={`wb-dialog wb-dialog--${size} ${className}`.trim()}
      footer={footer ? <div className="wb-ui wb-dialog__footer">{footer}</div> : undefined}
    >
      <div className={`wb-ui wb-dialog__body ${bodyClassName}`.trim()}>{children}</div>
    </Modal>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  children,
  confirmLabel = '确定',
  cancelLabel = '取消',
  tone = 'default',
  busy = false,
  confirmData,
  cancelData,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message?: ReactNode
  children?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  busy?: boolean
  confirmData?: DataAttrs
  cancelData?: DataAttrs
}) {
  return (
    <Dialog
      open={open}
      onClose={() => { if (!busy) onClose() }}
      title={title}
      size="sm"
      footer={(
        <>
          <Button variant="outline" onClick={onClose} disabled={busy} {...(cancelData ?? {})}>{cancelLabel}</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={busy} {...(confirmData ?? {})}>{confirmLabel}</Button>
        </>
      )}
    >
      {typeof message === 'string' ? <p className="wb-dialog__message">{message}</p> : message}
      {children}
    </Dialog>
  )
}

export function SideSheet({
  open,
  onClose,
  title,
  children,
  footer,
  width = 520,
  closeLabel = '关闭',
  className = '',
  bodyClassName = '',
  data,
}: {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  footer?: ReactNode
  width?: number
  closeLabel?: string
  className?: string
  bodyClassName?: string
  data?: DataAttrs
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusTimer = setTimeout(() => panelRef.current?.focus(), 0)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (event.defaultPrevented) return
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((node) => node.offsetParent !== null || node === document.activeElement)
      if (nodes.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      restoreRef.current?.focus?.()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="wb-ui wb-sheet-root" role="presentation">
      <div className="wb-sheet__scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`wb-sheet ${className}`.trim()}
        style={{ '--wb-sheet-width': `${width}px` } as CSSProperties}
        {...(data ?? {})}
      >
        <header className="wb-sheet__head">
          <h2 className="wb-sheet__title">{title}</h2>
          <IconButton label={closeLabel} icon={<IconCloseOutlineRegular size={16} />} onClick={onClose} />
        </header>
        <div className={`wb-sheet__body ${bodyClassName}`.trim()}>{children}</div>
        {footer ? <footer className="wb-sheet__foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}

/* ------------------------------ status atoms ----------------------------- */

export function Chip({
  tone = 'neutral',
  children,
  title,
  className = '',
}: {
  tone?: Tone
  children: ReactNode
  title?: string
  className?: string
}) {
  const toneClass = tone === 'neutral' ? '' : `wb-chip--${tone}`
  return <span className={`wb-chip ${toneClass} ${className}`.trim()} title={title}>{children}</span>
}

export function Banner({
  tone = 'info',
  children,
  action,
  role,
  className = '',
  ...rest
}: {
  tone?: 'info' | 'ok' | 'warn' | 'error'
  children: ReactNode
  action?: ReactNode
  role?: 'alert' | 'status'
  className?: string
} & DataAttrs) {
  const icon = tone === 'info' ? <IconInfoOutlineRegular size={15} /> : <IconWarningOutlineRegular size={15} />
  return (
    <div className={`wb-banner wb-banner--${tone} ${className}`.trim()} role={role} {...rest}>
      <span className="wb-banner__icon" aria-hidden="true">{icon}</span>
      <span className="wb-banner__text">{children}</span>
      {action ? <span className="wb-banner__action">{action}</span> : null}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
  compact = false,
  className = '',
  ...rest
}: {
  icon?: ReactNode
  title: string
  hint?: ReactNode
  action?: ReactNode
  compact?: boolean
  className?: string
} & DataAttrs) {
  return (
    <div className={`wb-empty ${compact ? 'wb-empty--compact' : ''} ${className}`.trim()} {...rest}>
      {icon ? <span className="wb-empty__icon" aria-hidden="true">{icon}</span> : null}
      <p className="wb-empty__title">{title}</p>
      {hint ? <p className="wb-empty__hint">{hint}</p> : null}
      {action ? <div className="wb-empty__action">{action}</div> : null}
    </div>
  )
}

export function Skeleton({
  width,
  height = 14,
  radius,
  className = '',
}: {
  width?: number | string
  height?: number | string
  radius?: number | string
  className?: string
}) {
  const style: CSSProperties = {}
  if (width !== undefined) style.width = typeof width === 'number' ? `${width}px` : width
  if (height !== undefined) style.height = typeof height === 'number' ? `${height}px` : height
  if (radius !== undefined) style.borderRadius = typeof radius === 'number' ? `${radius}px` : radius
  return <div className={`wb-skeleton ${className}`.trim()} style={style} aria-hidden="true" />
}

export function SkeletonRows({
  rows = 3,
  label = '正在加载…',
  widths,
  className = '',
}: {
  rows?: number
  label?: string
  widths?: readonly number[]
  className?: string
}) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className={`wb-skeleton-rows ${className}`.trim()}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="wb-skeleton wb-skeleton-row" style={{ width: `${widths?.[index] ?? Math.max(40, 88 - index * 12)}%` }} />
      ))}
    </div>
  )
}

export function InfoHelp({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <details
      className={`wb-help ${className}`.trim()}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        const details = event.currentTarget
        if (details.open) {
          details.open = false
          event.stopPropagation()
        }
      }}
    >
      <summary aria-label={label}>
        <IconInfoOutlineRegular size={15} />
      </summary>
      <div className="wb-help__panel" role="note">{children}</div>
    </details>
  )
}
