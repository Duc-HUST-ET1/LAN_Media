import * as React from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { CheckCircle as CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle"
import { Info as InfoIcon } from "@phosphor-icons/react/dist/csr/Info"
import { Spinner as SpinnerIcon } from "@phosphor-icons/react/dist/csr/Spinner"
import { Warning as WarningIcon } from "@phosphor-icons/react/dist/csr/Warning"
import { XCircle as XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: (
          <CheckCircleIcon
            className="size-5"
          />
        ),
        info: (
          <InfoIcon
            className="size-5"
          />
        ),
        warning: (
          <WarningIcon
            className="size-5"
          />
        ),
        error: (
          <XCircleIcon
            className="size-5"
          />
        ),
        loading: (
          <SpinnerIcon
            className="size-5 animate-spin"
          />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        closeButtonAriaLabel: "Đóng thông báo",
        classNames: {
          toast: "font-sans! text-[0.9375rem]! rounded-xl! py-3! pr-12! pl-4! gap-2.5! wrap-anywhere",
          icon: "text-primary-text size-5! m-0!",
          title: "font-medium! leading-snug!",
          // Sonner's own close button is a 20px dot on the corner; this one is easy to hit.
          closeButton: "transform-none! top-1/2! right-1! left-auto! size-[44px]! -translate-y-1/2! border-0! bg-transparent! text-muted-foreground! [&>svg]:size-4!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
