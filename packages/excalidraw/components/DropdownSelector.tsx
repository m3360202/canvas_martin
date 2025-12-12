import { Select } from "antd";
import { useCallback, useEffect, useState } from "react";

export const DropdownSelector = <T extends Object>({
  options,
  value,
  onChange,
  group,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  group: string;
}) => {
  const [selectValue, setSelectValue] = useState(value);
  const selectorChange = useCallback(
    (value: T) => {
      const newDiv = document.createElement("div");
      newDiv.id = "shadow_dom";
      document.querySelector(".excalidraw-container")!.appendChild(newDiv);
      setTimeout(() => {
        const divToRemove = document.getElementById("shadow_dom")!;

        document
          .querySelector(".excalidraw-container")!
          .removeChild(divToRemove);
      }, 0);

      onChange(value);
      setSelectValue(value);
    },
    [onChange],
  );
  useEffect(() => {
    setSelectValue(value);
    return () => {};
  }, [value]);

  return (
    <>
      <Select
        onKeyDown={(e) => {
          e.stopPropagation();
        }}
        onKeyUp={(e) => {
          e.stopPropagation();
        }}
        showSearch={group === "note-font-size"}
        size="small"
        value={selectValue}
        style={{ width: 180 }}
        onChange={selectorChange}
        options={options}
      />
    </>
  );
};
