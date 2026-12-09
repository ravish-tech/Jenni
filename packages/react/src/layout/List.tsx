import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Icon } from '../display/Icon';
import { VirtualList } from '../display/VirtualList';
import { attr, cx, type LayoutTone, type ListLines, type ListVariant } from './types';

type ListOwnProps<T extends ElementType, Item = any> = {
  as?: T;
  variant?: ListVariant;
  lines?: ListLines;
  insetDivider?: boolean;
  tone?: LayoutTone;
  virtual?: boolean;
  items?: Item[];
  renderItem?: (item: Item, index: number) => ReactNode;
  empty?: ReactNode;
  itemHeight?: number | ((index: number) => number);
  estimateHeight?: number;
  height?: number | string;
  overscan?: number;
  keyField?: string | ((item: Item, index: number) => string | number);
  followOutput?: boolean | 'smooth';
};

export type ListProps<T extends ElementType = 'div', Item = any> = ListOwnProps<T, Item> &
  Omit<ComponentPropsWithoutRef<T>, keyof ListOwnProps<T, Item>>;

export function List<T extends ElementType = 'div', Item = any>({
  as,
  variant = 'plain',
  lines = 1,
  insetDivider,
  tone,
  virtual,
  items,
  renderItem,
  empty,
  itemHeight,
  estimateHeight,
  height,
  overscan,
  keyField,
  followOutput,
  className,
  children,
  ...rest
}: ListProps<T, Item>) {
  const Tag: ElementType = as ?? 'div';
  const linesStr = String(lines);

  if (virtual && items) {
    const resolvedEstimate =
      estimateHeight ??
      (linesStr === 'compact' ? 32 : linesStr === '2' ? 60 : linesStr === '3' ? 76 : 44);

    const defaultRender = (item: Item, index: number): ReactNode => {
      if (renderItem) return renderItem(item, index);
      if (item != null && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        return (
          <ListItem
            title={(rec.title ?? rec.label) as ReactNode}
            description={rec.description as ReactNode}
            icon={rec.icon as string | ReactNode | undefined}
          />
        );
      }
      return <ListItem title={item == null ? '' : String(item)} />;
    };

    return (
      <VirtualList
        {...(rest as Record<string, unknown>)}
        items={items}
        renderItem={defaultRender}
        empty={empty}
        itemHeight={itemHeight}
        estimateHeight={resolvedEstimate}
        height={height}
        overscan={overscan}
        keyField={keyField}
        followOutput={followOutput}
        divided={variant === 'divided' || variant === 'card'}
        className={cx('j-list', className)}
        data-variant={attr(variant, 'plain')}
        data-lines={linesStr === '1' ? undefined : linesStr}
        data-inset-divider={insetDivider ? '' : undefined}
        data-tone={tone}
      />
    );
  }

  return (
    <Tag
      role={Tag === 'div' ? 'list' : undefined}
      {...rest}
      className={cx('j-list', className)}
      data-variant={attr(variant, 'plain')}
      data-lines={linesStr === '1' ? undefined : linesStr}
      data-inset-divider={insetDivider ? '' : undefined}
      data-tone={tone}
    >
      {children}
    </Tag>
  );
}

type ListItemOwnProps<T extends ElementType> = {
  as?: T;
  icon?: string | ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  /** Description truncation mode: `'end'` (default) or `'middle'` (keeps filename/suffix visible). */
  truncateDescription?: 'end' | 'middle';
  /** Enable inline title renaming. */
  renaming?: boolean;
  /** Initial value for inline rename input (defaults to string `title`). */
  renameValue?: string;
  /** Fired when user commits an inline rename with Enter. */
  onRename?: (nextValue: string) => void;
  /** Fired when user cancels an inline rename with Escape or blur. */
  onRenameCancel?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  lines?: ListLines;
  interactive?: boolean;
  selected?: boolean;
  current?: boolean | 'page';
  disabled?: boolean;
  tone?: LayoutTone;
  children?: ReactNode;
};

function splitMiddle(text: string): [string, string] {
  const sepIdx = Math.max(text.lastIndexOf('/'), text.lastIndexOf('\\'));
  if (sepIdx > 0 && sepIdx < text.length - 1) {
    return [text.slice(0, sepIdx), text.slice(sepIdx)];
  }
  if (text.length > 12) {
    const cut = Math.ceil(text.length * 0.6);
    return [text.slice(0, cut), text.slice(cut)];
  }
  return [text, ''];
}

export type ListItemProps<T extends ElementType = 'div'> = ListItemOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof ListItemOwnProps<T>>;

export function ListItem<T extends ElementType = 'div'>({
  as,
  icon,
  title,
  description,
  truncateDescription = 'end',
  renaming = false,
  renameValue,
  onRename,
  onRenameCancel,
  leading,
  trailing,
  lines,
  interactive,
  selected,
  current,
  disabled,
  tone,
  className,
  children,
  ...rest
}: ListItemProps<T>) {
  const Tag: ElementType = as ?? 'div';
  const isButton = Tag === 'button';
  const ariaCurrent = current === 'page' || current === true ? 'page' : undefined;
  const resolvedLeading =
    leading != null ? leading : typeof icon === 'string' ? <Icon name={icon} /> : icon;

  const [draft, setDraft] = useState('');
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const renameSettledRef = useRef(false);
  const renameInitialRef = useRef('');
  renameInitialRef.current =
    renameValue !== undefined ? renameValue : typeof title === 'string' ? title : '';

  useEffect(() => {
    if (!renaming) return;
    renameSettledRef.current = false;
    setDraft(renameInitialRef.current);
    requestAnimationFrame(() => {
      const input = renameInputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    });
  }, [renaming]);

  const commitRename = () => {
    if (renameSettledRef.current) return;
    renameSettledRef.current = true;
    onRename?.(draft);
  };

  const cancelRename = () => {
    if (renameSettledRef.current) return;
    renameSettledRef.current = true;
    onRenameCancel?.();
  };

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      commitRename();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelRename();
    }
  };

  const middleParts =
    truncateDescription === 'middle' && typeof description === 'string' && description.length > 0
      ? splitMiddle(description)
      : null;

  return (
    <Tag
      type={isButton ? 'button' : undefined}
      role={Tag === 'div' && !interactive && !selected ? 'listitem' : undefined}
      disabled={isButton && disabled ? true : undefined}
      aria-disabled={!isButton && disabled ? 'true' : undefined}
      aria-selected={selected ? 'true' : undefined}
      aria-current={ariaCurrent}
      {...rest}
      className={cx('j-list-item', className)}
      data-lines={lines != null ? String(lines) : undefined}
      data-interactive={interactive ? '' : undefined}
      data-renaming={renaming ? '' : undefined}
      data-tone={tone}
    >
      {resolvedLeading != null && <span className="j-list-item__leading">{resolvedLeading}</span>}
      <span className="j-list-item__body">
        {children != null ? (
          children
        ) : (
          <>
            {renaming ? (
              <input
                ref={renameInputRef}
                type="text"
                className="j-list-item__rename"
                value={draft}
                aria-label={typeof title === 'string' && title ? `Rename ${title}` : 'Rename item'}
                onChange={(e) => setDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onKeyDown={handleRenameKeyDown}
                onBlur={cancelRename}
              />
            ) : (
              title != null && <span className="j-list-item__title">{title}</span>
            )}
            {middleParts ? (
              <span
                className="j-list-item__description"
                data-truncate="middle"
                title={description as string}
              >
                <span className="j-list-item__desc-start">{middleParts[0]}</span>
                {middleParts[1] && <span className="j-list-item__desc-end">{middleParts[1]}</span>}
              </span>
            ) : (
              description != null && <span className="j-list-item__description">{description}</span>
            )}
          </>
        )}
      </span>
      {trailing != null && <span className="j-list-item__trailing">{trailing}</span>}
    </Tag>
  );
}
