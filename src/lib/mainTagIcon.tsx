import React from "react";
import { Bike, Cross, Flame, Home, Shirt, Sparkles, Tag } from "components/icons";

type Props = {
  id: string;
  className?: string;
};

const MainTagIcon = ({ id, className = "h-5 w-5" }: Props) => {
  if (id === "衣") return <Shirt className={className} />;
  if (id === "食") return <Flame className={className} />;
  if (id === "住") return <Home className={className} />;
  if (id === "行") return <Bike className={className} />;
  if (id === "其他") return <Sparkles className={className} />;
  if (id === "医") return <Cross className={className} />;
  return <Tag className={className} />;
};

export default MainTagIcon;
