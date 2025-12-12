import {
  forwardRef,
  memo,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { RadioChangeEvent } from "antd";
import { InputNumber, Radio, Space } from "antd";

interface PageSizeProps {}

const PageSize = memo(
  forwardRef((_: PageSizeProps, ref) => {
    const [value, setValue] = useState("infinite");
    const width = useRef(1920);
    const height = useRef(1080);
    const radioOptions = useMemo(
      () => [
        { value: "infinite", label: "Infinite Canvas" },
        { value: "custom", label: "Custom Canvas" },
      ],
      [],
    );
    const getPageSize = useCallback(() => {
      return {
        type: value,
        width: width.current,
        height: height.current,
      };
    }, [value]);

    useImperativeHandle(
      ref,
      () => ({
        getPageSize,
      }),
      [getPageSize],
    );

    const onChange = (e: RadioChangeEvent) => {
      const value = e.target.value;

      setValue(value);
    };

    return (
      <div>
        {/* <div>Page Size</div> */}
        {/* <div> */}
        <Radio.Group onChange={onChange} value={value}>
          <Space direction="vertical">
            {radioOptions.map((item) => (
              <Radio value={item.value} key={item.value}>
                {item.label}
              </Radio>
            ))}
            {value === "custom" && (
              <div style={{ width: "135px" }}>
                <InputNumber
                  style={{ marginBottom: "5px" }}
                  addonBefore={<div style={{ width: "10px" }}>W</div>}
                  defaultValue={1920}
                  size="small"
                  onChange={(value) => {
                    if (!value) return;
                    width.current = value;
                  }}
                />

                <InputNumber
                  addonBefore={<div>H</div>}
                  defaultValue={1080}
                  size="small"
                  onChange={(value) => {
                    if (!value) return;
                    height.current = value;
                  }}
                />
              </div>
            )}
          </Space>
        </Radio.Group>
        {/* </div> */}
      </div>
    );
  }),
);

export default PageSize;
