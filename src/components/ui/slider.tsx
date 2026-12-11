"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"
import { cn } from "cn"

interface SliderProps
  extends React.ComponentProps<typeof SliderPrimitive.Root> {
  /** Extra props for the thumb, where Radix exposes the `slider` role. */
  thumbProps?: React.ComponentProps<typeof SliderPrimitive.Thumb>
}

function Slider({ className, thumbProps, ...props }: SliderProps) {
  const { className: thumbClassName, ...thumbRest } = thumbProps ?? {}

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn(
        "relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-input"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="absolute h-full bg-primary"
        />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        data-slot="slider-thumb"
        className={cn(
          "block size-3.5 shrink-0 rounded-full border-2 border-primary bg-background shadow-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          thumbClassName
        )}
        {...thumbRest}
      />
    </SliderPrimitive.Root>
  )
}

export { Slider }
