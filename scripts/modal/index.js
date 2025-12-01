export default class Modal {
  #modals = new Map();

  constructor(openButtons) {
    this.#init(Array.from(openButtons));
  }

  #init(openButtons) {
    openButtons.forEach((button) => {
      const modalName = button.dataset.src;
      const modal = document.querySelector(`#${modalName}`);

      if (modal && !this.#modals.has(modalName)) {
        const closeButton = modal.querySelector('[data-action="close-modal"]');
        this.#modals.set(modalName, {
          element: modal,
          closeButton: closeButton,
        });

        this.#bindModalEvents(modalName);
      }

      button.addEventListener("click", () => {
        this.openModal(modalName);
      });
    });
  }

  #bindModalEvents(modalName) {
    const modalData = this.#modals.get(modalName);
    if (!modalData) return;

    const { element, closeButton } = modalData;

    if (closeButton) {
      closeButton.addEventListener("click", () => {
        this.closeModal(modalName);
      });
    }

    element.addEventListener("click", (e) => {
      if (e.target === element) {
        this.closeModal(modalName);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && element.classList.contains("is-active")) {
        this.closeModal(modalName);
      }
    });
  }

  openModal(modalName) {
    const modalData = this.#modals.get(modalName);
    if (modalData) {
      modalData.element.classList.add("is-active");
      document.body.style.overflow = "hidden";
    }
  }

  closeModal(modalName) {
    const modalData = this.#modals.get(modalName);
    if (modalData) {
      modalData.element.classList.remove("is-active");
      document.body.style.overflow = "";
    }
  }

  toggleModal(modalName) {
    const modalData = this.#modals.get(modalName);
    if (modalData) {
      if (modalData.element.classList.contains("is-active")) {
        this.closeModal(modalName);
      } else {
        this.openModal(modalName);
      }
    }
  }

  closeAllModals() {
    this.#modals.forEach((modalData, modalName) => {
      this.closeModal(modalName);
    });
  }

  isModalOpen(modalName) {
    const modalData = this.#modals.get(modalName);
    return modalData
      ? modalData.element.classList.contains("is-active")
      : false;
  }

  refresh(openButtons) {
    // Удаляем обработчики у старых кнопок
    const oldButtons = document.querySelectorAll('[data-action="open-modal"]');
    oldButtons.forEach((button) => {
      // Удаляем обработчик
      const oldHandler = button.onclick;
      if (oldHandler) {
        button.removeEventListener("click", oldHandler);
      }
    });

    // Добавляем новые обработчики
    this.#init(Array.from(openButtons));
  }
}
