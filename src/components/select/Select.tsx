import Select, {
  components,
  GroupBase,
  InputProps,
  ClearIndicatorProps,
  DropdownIndicatorProps,
  SingleValue,
  ActionMeta,
  MultiValue,
} from "react-select";
import CreatableSelect from "react-select/creatable";

import CrossIcon from "../../assets/icons/CrossIcon";
import DownArrowLarge from "../../assets/icons/DownArrowLarge";

export type Option = {
  value: string;
  label: string;
};

interface SelectComponentProps {
  inputId: string;
  options?: Option[];
  placeholder?: string;
  value?: Option | readonly Option[] | null;
  size?: "sm" | "md" | "lg";
  noOptionsMessage?: string;
  isCreatable?: boolean;
  isSearchable?: boolean;
  isMulti?: boolean;
  isDisabled?: boolean;
  width?: string;
  onCreateOption?: (inputValue: string) => void;
  onChange?: (
    newValue: SingleValue<Option> | MultiValue<Option>,
    actionMeta: ActionMeta<Option>
  ) => void;
}

const ClearIndicator = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: ClearIndicatorProps<Option, IsMulti, Group>
) => {
  return (
    <components.ClearIndicator {...props}>
      <CrossIcon />
    </components.ClearIndicator>
  );
};

const DropdownIndicator = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: DropdownIndicatorProps<Option, IsMulti, Group>
) => {
  return (
    <components.DropdownIndicator {...props}>
      <DownArrowLarge />
    </components.DropdownIndicator>
  );
};

const Input = <IsMulti extends boolean, Group extends GroupBase<Option>>(
  props: InputProps<Option, IsMulti, Group>
) => <components.Input {...props} autoComplete="off" />;

export default function SelectComponent({
  inputId,
  options,
  size,
  placeholder = "Select…",
  value,
  noOptionsMessage = "No options",
  isCreatable = false,
  isSearchable = false,
  isMulti = false,
  isDisabled = false,
  width = "90px",
  onCreateOption,
  onChange,
}: SelectComponentProps) {
  const SelectToUse = isCreatable ? CreatableSelect : Select;
  const styles = {
    container: (base: Record<string, unknown>) => ({
      ...base,
      flex: 1,
      display: "flex",
      alignItems: isMulti ? "stretch" : "center",
      width: width,
      padding: isMulti ? "4px 0 4px 8px" : "0 0 0 8px",
      height: isMulti ? "auto" : size === "sm" ? "24px" : size === "md" ? "32px" : "",
      minHeight: isMulti ? "40px" : undefined,
      opacity: isDisabled ? 0.55 : 1,
      border: "1px solid var(--clr-border)",
      borderRadius: 8,
      backgroundColor: "var(--clr-background-light)",
    }),
    control: (base: Record<string, unknown>) => ({
      ...base,
      width: "100%",
    }),
    placeholder: (base: Record<string, unknown>) => ({
      ...base,
      fontSize: "var(--12px)",
      fontWeight: 400,
      color: "var(--clr-text-muted)",
    }),
    valueContainer: (base: Record<string, unknown>) => ({
      ...base,
      fontSize: "var(--12px)",
      fontWeight: 400,
      gap: "4px",
      flex: 1,
      flexWrap: "wrap" as const,
    }),
    multiValue: (base: Record<string, unknown>) => ({
      ...base,
      display: "flex",
      alignItems: "center",
      gap: "4px",
      padding: "2px 4px",
      borderRadius: 4,
      backgroundColor: "var(--clr-background-medium)",
    }),
    multiValueLabel: (base: Record<string, unknown>) => ({
      ...base,
      fontSize: "var(--12px)",
    }),
    menu: (base: Record<string, unknown>) => ({
      ...base,
      marginTop: "4px",
      borderRadius: "8px",
      backgroundColor: "var(--clr-background-medium)",
      border: "1px solid var(--clr-border)",
      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
      overflow: "hidden",
      zIndex: 20,
    }),
    menuList: (base: Record<string, unknown>) => ({
      ...base,
      padding: "4px",
      maxHeight: "240px",
      overflowY: "auto" as const,
      overscrollBehavior: "contain" as const,
    }),
    option: (base: Record<string, unknown>, state: { isFocused: boolean }) => ({
      ...base,
      fontSize: "var(--12px)",
      fontWeight: 400,
      color: "var(--clr-text-base)",
      backgroundColor: state.isFocused
        ? "var(--clr-primary-hover-light)"
        : "transparent",
      color: state.isFocused ? "var(--clr-hover-text)" : "var(--clr-text-base)",
      padding: "8px 12px",
      cursor: "pointer",
    }),
  };

  if (isMulti) {
    return (
      <SelectToUse
        inputId={inputId}
        unstyled
        isMulti
        placeholder={placeholder}
        value={(value ?? []) as MultiValue<Option>}
        options={options}
        onChange={onChange}
        onCreateOption={onCreateOption}
        isSearchable={isSearchable}
        isDisabled={isDisabled}
        closeMenuOnSelect={false}
        noOptionsMessage={() => noOptionsMessage}
        classNamePrefix="react-select"
        components={{
          ClearIndicator,
          DropdownIndicator,
          Input,
        }}
        styles={styles}
      />
    );
  }

  return (
    <SelectToUse
      inputId={inputId}
      unstyled
      placeholder={placeholder}
      value={(value ?? null) as SingleValue<Option>}
      options={options}
      onChange={onChange}
      onCreateOption={onCreateOption}
      isSearchable={isSearchable}
      isDisabled={isDisabled}
      noOptionsMessage={() => noOptionsMessage}
      classNamePrefix="react-select"
      components={{
        ClearIndicator,
        DropdownIndicator,
        Input,
      }}
      styles={styles}
    />
  );
}
