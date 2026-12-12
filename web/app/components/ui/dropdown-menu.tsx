import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
export function Dropdown({
  label,
  children,
  items,
  value,
  onChange,
}: {
  label: string;
  children: React.ReactNode;
  items: Record<string, string>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className="header-button" aria-label={label}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={9}
          className="menu rounded-xl p-1.5 shadow-lg"
        >
          {Object.entries(items).map(([id, name]) => (
            <Menu.Item
              key={id}
              className="flex items-center justify-between gap-5 rounded-lg px-3 py-2 outline-none"
              onSelect={() => onChange(id)}
            >
              {name}
              {id === value && <Check size={16} />}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
