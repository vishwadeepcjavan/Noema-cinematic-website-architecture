export const Button = ({ children, onClick, className = '' }) => (
  <button className={`button-primary ${className}`} onClick={onClick}>
    {children}
  </button>
);
