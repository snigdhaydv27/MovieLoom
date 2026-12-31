import Brand from "./Brand";
import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Search, X } from "lucide-react";
import useAuthStore from "../stores/authUser";
import { useContentStore } from "../stores/content";

const links = [
  ["dashboard", "Dashboard"],
  ["movie", "Movies"],
  ["tv", "TV Shows"],
  ["rooms", "Movie rooms"],
  ["profile", "Taste profile"],
  ["history", "Search History"],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const header = useRef(null);
  const { contentType, setContentType } = useContentStore();
  const { pathname } = useLocation();
  const [, page, type] = pathname.split("/");
  const active = page === "watch" ? type : page || contentType;

  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!header.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <header ref={header} onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}
      className="relative z-40 max-w-7xl mx-auto flex items-center justify-between px-4 h-20 text-sm font-medium text-white">
      <Link to="/" onClick={() => setOpen(false)}><Brand /></Link>
      <nav aria-label="Main" className={open
        ? "absolute top-20 inset-x-4 rounded-2xl p-4 border border-white/10 bg-black lg:contents"
        : "hidden lg:contents"}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:gap-6">
          {links.map(([key, name]) => {
            const catalog = key === "movie" || key === "tv";
            return <Link key={key} to={catalog ? "/" : "/" + key}
              className="py-3 hover:text-violet-200 aria-[current=page]:text-violet-300 aria-[current=page]:font-bold"
              aria-current={active === key ? "page" : undefined}
              onClick={() => {
                if (catalog) setContentType(key);
                setOpen(false);
              }}>{name}</Link>;
          })}
        </div>
        {open && <div className="lg:absolute lg:top-20 lg:right-4 lg:w-56 bg-black lg:p-4 lg:rounded-xl lg:border border-white/10">
          <div className="flex items-center gap-3 py-3 break-all">
            <img src={user.image} alt="" className="size-10 rounded-full" />{user.username}
          </div>
          <button className="w-full py-2 bg-myColor-500 rounded-lg hover:bg-myColor-600" onClick={logout}>Logout</button>
        </div>}
      </nav>
      <div className="flex gap-5 items-center">
        <Link to="/search" aria-label="Search" onClick={() => setOpen(false)}><Search /></Link>
        <button aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          <img src={user.image} alt="Avatar" className="hidden lg:block size-10 rounded-full ring-2 ring-violet-300/50" />
          {open ? <X className="lg:hidden" /> : <Menu className="lg:hidden" />}
        </button>
      </div>
    </header>
  );
}
