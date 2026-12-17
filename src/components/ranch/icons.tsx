import {
  Anchor,
  Building2,
  Droplet,
  KeyRound,
  Landmark,
  SprayCan,
  Waves,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ContaPadrao } from "@/lib/ranch";

export const ICONES: Record<ContaPadrao, LucideIcon> = {
  Água: Droplet,
  Energia: Zap,
  IPTU: Landmark,
  Condomínio: Building2,
  Aluguel: KeyRound,
  Faxina: SprayCan,
  Marina: Anchor,
  Internet: Wifi,
  Piscineiro: Waves,
};
