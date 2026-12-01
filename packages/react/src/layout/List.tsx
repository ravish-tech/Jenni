import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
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

export type ListItemProps<T extends ElementType = 'div'> = ListItemOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof ListItemOwnProps<T>>;

export function ListItem<T extends ElementType = 'div'>({
  as,
  icon,
  title,
  description,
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
      data-tone={tone}
    >
      {resolvedLeading != null && <span className="j-list-item__leading">{resolvedLeading}</span>}
      <span className="j-list-item__body">
        {children != null ? (
          children
        ) : (
          <>
            {title != null && <span className="j-list-item__title">{title}</span>}
            {description != null && <span className="j-list-item__description">{description}</span>}
          </>
        )}
      </span>
      {trailing != null && <span className="j-list-item__trailing">{trailing}</span>}
    </Tag>
  );
}
