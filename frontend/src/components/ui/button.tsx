import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'pressable relative inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap font-medium outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** Filled accent: the one primary action on a surface. */
        default: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed',
        /** Gray filled: secondary actions. */
        secondary: 'bg-fill text-label hover:bg-fill-strong',
        /** Kept for existing call sites; renders as the gray secondary style. */
        outline: 'bg-fill text-label hover:bg-fill-strong',
        /** Tinted accent: secondary action that still carries the accent. */
        soft: 'bg-accent-tint text-accent hover:brightness-95 dark:hover:brightness-110',
        /** No chrome until hovered: toolbars and rows. */
        ghost: 'text-label-2 hover:bg-fill-2 hover:text-label',
        /** Accent text only. */
        plain: 'text-accent hover:bg-accent-tint',
        /** Destructive text (row actions, sign out). */
        danger: 'text-danger hover:bg-danger-tint',
        /** Destructive filled: confirmation of an irreversible action. */
        destructive: 'bg-danger text-white hover:brightness-110',
      },
      size: {
        default: 'h-9 rounded-[10px] px-4 text-[0.875rem]',
        sm: 'h-8 rounded-lg px-3 text-[0.8125rem]',
        lg: 'h-11 rounded-xl px-5 text-[0.9375rem]',
        icon: 'h-9 w-9 rounded-[10px]',
        'icon-sm': 'h-8 w-8 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Shows a spinner and blocks further presses while an action is running. */
  loading?: boolean
}

export function Button({ className, variant, size, loading, disabled, children, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant, size, className }))} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  )
}

export { buttonVariants }
