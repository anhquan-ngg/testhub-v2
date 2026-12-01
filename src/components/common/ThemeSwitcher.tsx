"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const options = { light: Sun, dark: Moon, system: Monitor } as const;

/** Set the user's color preference independently of the resolved color scheme. */
export function ThemeSwitcher() {
  const t = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const preference = theme === "dark" || theme === "system" ? theme : "light";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label={t("label")} title={t("label")} className="shrink-0 cursor-pointer border-border bg-card text-foreground hover:bg-accent dark:border-border dark:bg-card dark:hover:bg-accent">
          <Sun className="dark:hidden" aria-hidden="true" />
          <Moon className="hidden dark:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-36">
        <DropdownMenuRadioGroup value={preference} onValueChange={setTheme} aria-label={t("label")}>
          {(Object.keys(options) as (keyof typeof options)[]).map((mode) => {
            const Icon = options[mode];
            return (
              <DropdownMenuRadioItem key={mode} value={mode} className="min-h-9 cursor-pointer data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground">
                <Icon aria-hidden="true" /> {t(mode)}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
