import type { ReactElement } from "react";

export default function TechText(props: {
  text: string;
  className?: string;
  fontSize?: number;
  fontWeight?: number;
  align?: "left" | "center" | "right";
  accentColor?: string;
  accentPeriod?: boolean;
  dashLength?: number;
  dashGap?: number;
  strokeWidth?: number;
  specks?: number;
  labels?: boolean;
  sweep?: boolean;
}): ReactElement;
