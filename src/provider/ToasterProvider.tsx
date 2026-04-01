import { Toaster } from "react-hot-toast";

const ToasterProvider = () => {
  return (
    <Toaster
      toastOptions={{
        style: {
          background: "#333",
          color: "#fff",
          maxWidth: "600px",
          whiteSpace: "nowrap",
        },
      }}
    />
  );
};

export default ToasterProvider;
