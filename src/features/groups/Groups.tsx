import React, { useState, useMemo } from "react";
import ChevronDown from "../../assets/icons/ChevronDown";
import ChevronLeft from "../../assets/icons/ChevronLeft";
import { ListsQuery } from "../../core/graphql/queries";
import { useQuery } from "../../core/local/client";
import { useParams } from "react-router-dom";
import CreateGroup from "./lists-settings/CreateListItem";
import GroupItem from "./GroupItem";
import { Button, IconButton } from "../../components/button/Button";
import { resetListState } from "../../core/stores/listStore";
import Spinner from "../../components/spinner/Spinner";
import PlusFolderIcon from "../../assets/icons/PlusFolderIcon";
const GroupAccordion: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
  const { uuid } = useParams();

  const [createNewGroup, setCreateNewGroup] = useState<boolean>(false);

  function handleNewGroup() {
    setIsCollapsed(false);
    setCreateNewGroup(true);
  }

  const [result] = useQuery({
    query: ListsQuery,
    context: useMemo(() => ({ additionalTypenames: ["Reference"] }), []),
    variables: {
      id: uuid || null,
    },
  });

  const { data, fetching } = result;

  const groups = useMemo(() => {
    const listGroups = data?.projects?.[0]?.listSet || [];
    return [
      { id: null, name: "All" },
      ...listGroups.map((g: { id: string; name: string }) => ({
        id: g.id,
        name: g.name,
      })),
    ];
  }, [data]);

  const SelectAll = () => (
    <Button
      aria-haspopup="listbox"
      aria-controls={`entries-container-All`}
      aria-expanded={groups[0].id === activeGroupId}
      onClick={() => {
        setActiveGroupId(groups[0].id);
        resetListState()
      }}
      label={"All entries"}
      icon={
        <span
          style={{
            borderRadius: "100%",
            width: 16,
            height: 16,
            border: "1.5px solid var(--clr-border)",
          }}
        ></span>
      }
      size="md"
      style={{
        width: "100%",
        backgroundColor:
          groups[0].id === activeGroupId
            ? "var(--clr-primary-background)"
            : "inherit",
        color:
          groups[0].id === activeGroupId
            ? "var(--clr-primary-text-base)"
            : "inherit",
        border: "1px solid var(--clr-border)",
        borderTopLeftRadius: 8,
        borderBottomLeftRadius: 8,
        borderTopRightRadius: 32,
        borderBottomRightRadius: 32,
        justifyContent: "flex-start",
        paddingLeft: 8,
        fontSize: "var(--12px)",
      }}
    />
  );

  return (
    <>
      <div style={{ padding: "0 16px" }}>
        <SelectAll />
      </div>

      <div>
        <header
          className="flex items-center justify-between"
          style={{ padding: "24px 24px 8px 24px" }}
        >
          <h3 id="groups" className="flex items-center gap-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
            </svg>
            <span className="fs-500">{"Groups"}</span>
          </h3>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <Button
              label={"Add new group"}
              withIcon
              size="sm"
              onClick={handleNewGroup}
              icon={<PlusFolderIcon />}
            />
            <IconButton
              label={"Collapse groups"}
              size="sm"
              icon={isCollapsed ? <ChevronLeft /> : <ChevronDown />}
              onClick={() => setIsCollapsed(!isCollapsed)}
              controls="groups-content"
            />
          </div>
        </header>

        {!isCollapsed && (
          <div>
            {createNewGroup ? (
              <CreateGroup setCreateNewGroup={setCreateNewGroup} />
            ) : null}
            {fetching ? (
              <div
                className="flex justify-center"
                role="status"
                aria-live="polite"
              >
                <Spinner size="sm" />
              </div>
            ) : (
              <>
                {groups.length === 1 && !createNewGroup ? (
                  <div
                  className="fs-14"
                    style={{
                      margin: "0 16px 0 32px",
                      padding: "4px 4px 4px 12px",
                      border: "1px solid var(--clr-border)",
                      borderTopRightRadius: 32,
                      borderBottomRightRadius: 32,
                    }}
                  >
                    {"No group created yet."}
                  </div>
                ) : (
                  <ul
                    aria-labelledby="groups"
                    id="groups-list"
                    className="remove-list-styles"
                    style={{ padding: "0 16px 0 32px" }}
                  >
                    {groups.slice(1).map((group) => (
                      <GroupItem
                        key={group.id ?? "all"}
                        group={group}
                        listName={group.name}
                        listId={group.id ?? "all"}
                        activeGroupId={activeGroupId}
                        hoveredGroupId={hoveredGroupId}
                        setActiveGroupId={setActiveGroupId}
                        setHoveredGroupId={setHoveredGroupId}
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default GroupAccordion;
