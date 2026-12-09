"use client";

import Swal from "sweetalert2";

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 4000,
  timerProgressBar: true,
  heightAuto: false,
  background: "#FFFFFF",
  color: "#16221E",
  didOpen: (toast) => {
    toast.onmouseenter = Swal.stopTimer;
    toast.onmouseleave = Swal.resumeTimer;
  },
});

export function showToast(options: {
  icon: "success" | "error" | "info" | "warning";
  title: string;
  text?: string;
}) {
  return Toast.fire({
    icon: options.icon,
    title: options.title,
    text: options.text,
  });
}

export async function confirmTypeDeleteModal(): Promise<boolean> {
  const result = await Swal.fire({
    title: "Confirm Deletion Request",
    html: `<p style="font-size:14px;color:#4A5D56;margin-bottom:8px;">Type <strong>DELETE</strong> to confirm your request. An administrator will review and notify you once your data is removed.</p>`,
    input: "text",
    inputPlaceholder: "Type DELETE",
    inputAttributes: {
      "aria-label": "Type DELETE to confirm your request",
      autocapitalize: "characters",
      autocomplete: "off",
    },
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Send Deletion Request",
    cancelButtonText: "Cancel",
    confirmButtonColor: "#B42318",
    cancelButtonColor: "#184638",
    heightAuto: false,
    background: "#FFFFFF",
    color: "#16221E",
    didOpen: () => {
      const confirmBtn = Swal.getConfirmButton();
      const input = Swal.getInput();
      if (confirmBtn) {
        confirmBtn.disabled = true;
      }
      if (input && confirmBtn) {
        input.addEventListener("input", () => {
          confirmBtn.disabled = input.value.trim() !== "DELETE";
        });
      }
    },
    preConfirm: (value) => {
      if ((value || "").trim() !== "DELETE") {
        Swal.showValidationMessage('Please type "DELETE" in all caps to confirm.');
        return false;
      }
      return true;
    },
  });

  return Boolean(result.isConfirmed);
}
