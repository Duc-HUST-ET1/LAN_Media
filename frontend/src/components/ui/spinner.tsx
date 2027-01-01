import * as React from "react"
import { cn } from "@/lib/utils"

import { Spinner as SpinnerIcon } from "@phosphor-icons/react/dist/csr/Spinner"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <SpinnerIcon
      data-slot="spinner"
      role="status"
      aria-label="Đang xử lý"
      className={cn("size-5 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
