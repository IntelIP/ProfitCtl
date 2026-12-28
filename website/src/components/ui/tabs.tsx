import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { motion, useReducedMotion } from "motion/react"
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const TabsMotion = React.createContext<{ id: string; value: unknown }>({ id: "", value: undefined })

function Tabs({
  className,
  orientation = "horizontal",
  defaultValue,
  onValueChange,
  ...props
}: TabsPrimitive.Root.Props) {
  const id = React.useId()
  const [value, setValue] = React.useState<unknown>(defaultValue)
  return (
    <TabsMotion.Provider value={{ id, value }}>
      <TabsPrimitive.Root
        data-slot="tabs"
        data-orientation={orientation}
        defaultValue={defaultValue}
        onValueChange={(next, details) => {
          setValue(next)
          onValueChange?.(next, details)
        }}
        className={cn(
          "group/tabs flex gap-2 data-horizontal:flex-col",
          className
        )}
        {...props}
      />
    </TabsMotion.Provider>
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit max-w-full items-center justify-center gap-1 rounded-lg bg-secondary p-1 text-muted-foreground group-data-vertical/tabs:flex-col",
  { variants: { variant: { default: "", line: "rounded-none bg-transparent p-0" } }, defaultVariants: { variant: "default" } }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, children, value, ...props }: TabsPrimitive.Tab.Props) {
  const tabs = React.useContext(TabsMotion)
  const reduce = useReducedMotion()
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      value={value}
      className={cn(
        "relative isolate inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-label whitespace-nowrap text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-active:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {tabs.value === value && (
        <motion.span
          layoutId={`${tabs.id}-indicator`}
          aria-hidden="true"
          className="absolute inset-0 -z-10 rounded-md bg-card shadow-sm dark:bg-accent"
          transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0.1 }}
        />
      )}
      {children}
    </TabsPrimitive.Tab>
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-body focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
