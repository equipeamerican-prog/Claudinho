import {
  Anchor,
  Building2,
  KeyRound,
  SprayCan,
  Waves,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ContaPadrao } from "@/lib/ranch";

export const ICONES: Record<ContaPadrao, LucideIcon> = {
  Energia: Zap,
  Condomínio: Building2,
  Aluguel: KeyRound,
  Faxina: SprayCan,
  Marina: Anchor,
  Internet: Wifi,
  Piscineiro: Waves,
};
