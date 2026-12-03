import { createHashHref, navigate } from "../router";

function isPlainLeftClick(event) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey
  );
}

export function HashLink({ to, onClick, target, children, ...rest }) {
  const href = createHashHref(to);

  function handleClick(event) {
    if (onClick) {
      onClick(event);
    }
    if (event.defaultPrevented || !isPlainLeftClick(event)) {
      return;
    }
    if (target && target !== "_self") {
      return;
    }
    event.preventDefault();
    navigate(to);
  }

  return (
    <a href={href} target={target} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
