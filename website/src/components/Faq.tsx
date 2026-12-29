import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Accordion hiddenUntilFound className="border-t">
      {items.map((item) => (
        <AccordionItem key={item.q} value={item.q} className="border-b">
          <AccordionTrigger className="cursor-pointer items-center gap-4 py-5 text-title hover:no-underline">{item.q}</AccordionTrigger>
          <AccordionContent className="max-w-prose pb-5 text-reading text-muted-foreground">
            <p>{item.a}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
