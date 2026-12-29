import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CopyButton from "./CopyButton";

type Surface = { id: string; label: string; title: string; detail: string; where: string; command: string };

function Command({ text }: { text: string }) {
  return text.split(/(?<=[\/\\-])/).map((part, index) => (
    <span key={index}>{part}{/[\/\\-]$/.test(part) ? <wbr /> : null}</span>
  ));
}

function CommandBlock({ text, label, paste }: { text: string; label: string; paste: boolean }) {
  return (
    <div className="dark flex min-w-0 flex-col gap-3 overflow-x-auto rounded-xl border bg-background p-4 text-foreground">
      <p className="text-caption text-muted-foreground">{label}</p>
      <pre className="min-w-0 font-mono text-code whitespace-pre-wrap"><code><Command text={text} /></code></pre>
      <div className="flex items-center justify-between gap-3">
        {paste ? <span className="flex items-center gap-1.5 text-caption text-muted-foreground">Paste, then press <Kbd>Enter</Kbd></span> : <span />}
        <CopyButton text={text} label="Copy the command" />
      </div>
    </div>
  );
}

export default function Surfaces({ items }: { items: Surface[] }) {
  return (
    <Tabs defaultValue={items[0].id} className="min-w-0 gap-6">
      <TabsList aria-label="Where ProfitCtl runs" className="grid w-full grid-cols-3">
        {items.map((item) => <TabsTrigger key={item.id} value={item.id} className="px-2">{item.label}</TabsTrigger>)}
      </TabsList>
      {items.map((item) => (
        <TabsContent key={item.id} value={item.id} keepMounted className="grid min-w-0 gap-6 shell-expanded:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] shell-expanded:items-start shell-large:gap-12">
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="text-title">{item.title}</h3>
            <p className="text-reading text-muted-foreground">{item.detail}</p>
          </div>
          <CommandBlock text={item.command} label={item.where} paste={item.id !== "ci"} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
