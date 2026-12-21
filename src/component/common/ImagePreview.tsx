import React, { FC } from "react";
import PortalComponent from "component/PopUp/PortalComponent";

type Props = {
  src: string;
  alt?: string;
  onClose: () => void;
};

const ImagePreview: FC<Props> = ({ src, alt = "预览", onClose }) => {
  return (
    <PortalComponent>
      <button
        type="button"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        onClick={onClose}
      >
        <img
          src={src}
          alt={alt}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
      </button>
    </PortalComponent>
  );
};

export default ImagePreview;
