import React from "react";
import { Bike, Flame, Home, Shirt, Sparkles, Tag } from "components/icons";

type Props = {
  id: string;
  className?: string;
};

const MainTagIcon = ({ id, className = "h-5 w-5" }: Props) => {
  if (id === "衣") return <Shirt className={className} />;
  if (id === "食") return <Flame className={className} />;
  if (id === "住") return <Home className={className} />;
  if (id === "行") return <Bike className={className} />;
  if (id === "探索") return <Sparkles className={className} />;
  if (id === "其他") return <Tag className={className} />;
  return <Tag className={className} />;
};

export default MainTagIcon;
