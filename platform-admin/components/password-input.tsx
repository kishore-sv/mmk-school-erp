"use client"

import { useState } from "react"
import { IconEye, IconEyeOff } from "@tabler/icons-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function PasswordInput({
  className,
  id,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false)
  const toggleId = id ? `${id}-toggle` : undefined

  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        className={cn("pr-10", className)}
        {...props}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-0 right-0"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={id}
        id={toggleId}
      >
        {visible ? <IconEyeOff /> : <IconEye />}
      </Button>
    </div>
  )
}