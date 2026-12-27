import { IconButton } from "../../../components/button/Button";
import ChevronLeft from "../../../assets/icons/ChevronLeft";

type SidebarToggleProps = {
  open: boolean;
  onToggle: () => void;
};

export function SidebarToggle({ open, onToggle }: SidebarToggleProps) {
  return (
    <span className="sidebar-toggle">
      <IconButton
        label={open ? "Close sidebar" : "Open sidebar"}
        size="md"
        expanded={open}
        onClick={onToggle}
        icon={
          <span
            style={{
              display: "grid",
              transform: open ? "none" : "rotate(180deg)",
            }}
          >
            <ChevronLeft />
          </span>
        }
      />
    </span>
  );
}
