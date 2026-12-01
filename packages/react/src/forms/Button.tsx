import { use, type ComponentProps, type MouseEvent } from 'react';
import { Icon } from '../display/Icon';
import { ButtonGroupContext, cx, flag, sizeAttr, type ButtonVariant, type Size, type Tone } from './types';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: Size;
  tone?: Tone;
  /** Leading icon name resolved via Icon / icon registry. */
  icon?: string;
  loading?: boolean;
  iconOnly?: boolean;
  fullWidth?: boolean;
  /** Marks this button as the dialog's primary default Enter action (`data-default-action`). */
  default?: boolean;
}

export function Button({
  variant,
  size,
  tone,
  icon,
  loading,
  iconOnly,
  fullWidth,
  default: isDefault,
  disabled,
  type = 'button',
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const group = use(ButtonGroupContext);
  const v = variant ?? group?.variant;
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };
  return (
    <button
      type={type}
      className={cx('j-button', className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      data-variant={v && v !== 'solid' ? v : undefined}
      data-size={sizeAttr(size ?? group?.size)}
      data-tone={tone ?? group?.tone}
      data-loading={flag(loading)}
      data-icon-only={flag(iconOnly)}
      data-full-width={flag(fullWidth)}
      data-default-action={flag(isDefault)}
      onClick={handleClick}
      {...rest}
    >
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

export interface ButtonGroupProps extends ComponentProps<'div'> {
  variant?: ButtonVariant;
  size?: Size;
  tone?: Tone;
  fullWidth?: boolean;
}

export function ButtonGroup({ variant, size, tone, fullWidth, className, ...rest }: ButtonGroupProps) {
  return (
    <ButtonGroupContext value={{ variant, size, tone }}>
      <div role="group" className={cx('j-button-group', className)} data-full-width={flag(fullWidth)} {...rest} />
    </ButtonGroupContext>
  );
}
