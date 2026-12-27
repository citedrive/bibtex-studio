import { useState } from "react";
import Select, {
  components,
  GroupBase,
  ClearIndicatorProps,
  DropdownIndicatorProps,
  MultiValueRemoveProps,
  OnChangeValue,
  ActionMeta,
  SingleValue,
  OptionProps,
  SingleValueProps,
} from "react-select";
import { MixerHorizontalIcon } from "@radix-ui/react-icons";
import "./select.css";
import CrossIcon from "../../../assets/icons/CrossIcon";
import DownArrowLarge from "../../../assets/icons/DownArrowLarge";
import { useLocalData } from "../../../core/local/hooks";
import { loadProject, projectTags } from "../../../core/local/store";
import { toggleTag, tagStore, resetTags } from "../../../core/stores/tagStore";
import { setEntryType, entryTypeStore, resetEntryType } from "../../../core/stores/entryTypeStore";
import { useStore } from "@nanostores/react";
import { useParams } from "react-router-dom";
import { Button, IconButton } from "../../../components/button/Button";
import DialogComposition from "../../../components/dialog/Dialog";
import styles from "./select.module.css";

interface TagOption {
  value: string;
  label: string;
}

interface EntryTypeOption {
  value: string;
  label: string;
}

const handleTagChange = (
  _selected: OnChangeValue<TagOption, true>,
  actionMeta: ActionMeta<TagOption>
) => {
  switch (actionMeta.action) {
    case "select-option":
      if (actionMeta.option) toggleTag(actionMeta.option.label);
      break;
    case "remove-value":
      if (actionMeta.removedValue) toggleTag(actionMeta.removedValue.label);
      break;
    case "clear":
      resetTags();
      break;
  }
};

const handleEntryTypeChange = (
  selected: SingleValue<EntryTypeOption>,
  actionMeta: ActionMeta<EntryTypeOption>
) => {
  switch (actionMeta.action) {
    case "select-option":
      if (selected) setEntryType(selected.value);
      break;
    case "clear":
      setEntryType(null);
      break;
  }
};

const ClearIndicator = <
  Option,
  IsMulti extends boolean,
  Group extends GroupBase<Option>
>(
  props: ClearIndicatorProps<Option, IsMulti, Group>
) => (
  <components.ClearIndicator {...props}>
    <CrossIcon />
  </components.ClearIndicator>
);

const DropdownIndicator = <Option, IsMulti extends boolean, Group extends GroupBase<Option>>(
  props: DropdownIndicatorProps<Option, IsMulti, Group>
) => (
  <components.DropdownIndicator {...props}>
    <DownArrowLarge />
  </components.DropdownIndicator>
);

const MultiValueRemove = <Option, IsMulti extends boolean>(
  props: MultiValueRemoveProps<Option, IsMulti>
) => (
  <components.MultiValueRemove {...props}>
    <CrossIcon />
  </components.MultiValueRemove>
);

const EntryTypeOption = (props: OptionProps<EntryTypeOption, false>) => (
  <components.Option {...props}>
    <span style={{ color: "var(--editor-entry-type)", fontWeight: "500" }}>
      {props.data.label}
    </span>
  </components.Option>
);

const EntryTypeSingleValue = (props: SingleValueProps<EntryTypeOption, false>) => (
  <components.SingleValue {...props}>
    <span
      style={{
        color: "var(--editor-entry-type)",
        fontWeight: "500",
        padding: "0 8px",
        borderRadius: "var(--br-sm)",
        backgroundColor: "var(--clr-background-light)",
        border: "1px solid var(--editor-entry-type)",
        display: "inline-block",
        fontSize: "var(--12px)",
      }}
    >
      {props.data.label}
    </span>
  </components.SingleValue>
);

export default function Keywords({ embedded = false }: { embedded?: boolean }) {
  const activeTags = useStore(tagStore);
  const activeEntryType = useStore(entryTypeStore);
  const { uuid } = useParams<{ uuid: string }>();
  const [open, setOpen] = useState(false);

  const { data, fetching, error } = useLocalData(
    async () => {
      const project = await loadProject(uuid || "");
      return {
        tags: projectTags(project),
        entryTypes: Array.from(
          new Set(
            project.references
              .map((reference) => reference.entryType)
              .filter((value) => value && value.trim() !== ""),
          ),
        ),
      };
    },
    [uuid],
    !uuid,
  );

  const tagOptions: TagOption[] =
    data?.tags.map((tag) => ({
      value: tag.id,
      label: tag.name,
    })) || [];

  const tagValue: TagOption[] = activeTags
    ? activeTags
        .map((tag) => tagOptions.find((opt) => opt.label === tag))
        .filter((opt): opt is TagOption => !!opt)
    : [];

  const uniqueEntryTypes: string[] = data?.entryTypes ?? [];

  const entryTypeOptions: EntryTypeOption[] = uniqueEntryTypes.map((entryType) => ({
    value: entryType,
    label: `@${entryType}`,
  }));

  const entryTypeValue: EntryTypeOption | null = activeEntryType
    ? entryTypeOptions.find((opt) => opt.value === activeEntryType) || null
    : null;

  const filterCount = (activeEntryType ? 1 : 0) + (activeTags?.length ?? 0);

  const clearFilters = () => {
    resetTags();
    resetEntryType();
  };

  return (
    <>
      <span className={styles.filterTrigger}>
        <IconButton
          label={filterCount ? `Filters, ${filterCount} active` : "Open filters"}
          size={embedded ? "md" : "lg"}
          hashpopup="dialog"
          expanded={open}
          icon={<MixerHorizontalIcon />}
          onClick={() => setOpen(true)}
          style={
            embedded
              ? {
                  border: "none",
                  backgroundColor: filterCount
                    ? "var(--clr-primary-hover-light)"
                    : "transparent",
                  color: filterCount ? "var(--clr-hover-text)" : undefined,
                }
              : filterCount
                ? {
                    backgroundColor: "var(--clr-primary-hover-light)",
                    color: "var(--clr-hover-text)",
                    borderColor: "var(--clr-primary-hover)",
                  }
                : undefined
          }
        />
        {filterCount ? (
          <span className={styles.filterCount} aria-hidden="true">
            {filterCount}
          </span>
        ) : null}
      </span>

      <DialogComposition
        title="Filters"
        open={open}
        onOpenChange={setOpen}
        width="420px"
        overflowVisible
      >
        <div className={styles.filterModal}>
          {error ? <p>{"Error loading tags"}</p> : null}

          {entryTypeOptions.length > 0 ? (
            <div className={styles.filterField}>
              <span>{"Entry type"}</span>
              <Select<EntryTypeOption, false>
                unstyled
                value={entryTypeValue}
                className={styles["react-select-container"]}
                classNamePrefix="react-select"
                placeholder={fetching ? "Loading Entry Types..." : "Filter by entry type"}
                noOptionsMessage={() => "No entry types available"}
                isClearable
                onChange={handleEntryTypeChange}
                options={entryTypeOptions}
                components={{
                  ClearIndicator,
                  DropdownIndicator,
                  Option: EntryTypeOption,
                  SingleValue: EntryTypeSingleValue,
                }}
              />
            </div>
          ) : null}

          <div className={styles.filterField}>
            <span>{"Keywords"}</span>
            <Select<TagOption, true>
              unstyled
              value={tagValue}
              className={styles["react-select-container"]}
              classNamePrefix="react-select"
              placeholder={fetching ? "Loading Keywords..." : "Filter by keywords"}
              noOptionsMessage={() => "No options"}
              isMulti
              onChange={handleTagChange}
              options={tagOptions}
              components={{ ClearIndicator, DropdownIndicator, MultiValueRemove }}
            />
          </div>

          <div className={styles.filterActions}>
            <Button
              label={"Clear filters"}
              size="md"
              onClick={clearFilters}
              disabled={!filterCount}
            />
            <Button
              label={"Done"}
              size="md"
              primary
              onClick={() => setOpen(false)}
            />
          </div>
        </div>
      </DialogComposition>
    </>
  );
}
