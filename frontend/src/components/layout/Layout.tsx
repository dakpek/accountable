import { Outlet } from "react-router";
import { Sidebar } from "./Sidebar";
import s from "./layout.module.css";

export function Layout() {
  return (
    <div className={s.shell}>
      <Sidebar />
      <main className={s.main}>
        <Outlet />
      </main>
    </div>
  );
}
