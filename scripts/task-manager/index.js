export default class TaskManager {
  #state = {
    tasks: [],
    currentFilter: "all",
    searchQuery: "",
    sortBy: "title",
    sortOrder: "asc",
    isLoading: false,

    currentPage: 1,
    tasksPerPage: 5,
    totalTasks: 0,
  };

  #ModalConstructor = null;
  #modals = null;
  #API = null;

  constructor(API, modal) {
    this.#API = API;
    this.#ModalConstructor = modal;

    this.#init();
  }

  // Инициализация событий
  async #init() {
    try {
      this.#syncStateWithURL();
      this.#setupURLListener();
      this.#bindEvents();

      await this.#loadTasks();
      window.dispatchEvent(new PopStateEvent("popstate"));
    } catch (error) {
      this.#setLoading(false);
    }
  }

  // Работа с URL
  #syncStateWithURL() {
    const urlParams = new URLSearchParams(window.location.search);

    this.#state.currentFilter = urlParams.get("filter") || "all";
    this.#state.searchQuery = urlParams.get("search") || "";
    this.#state.sortOrder = urlParams.get("sortOrder") || "asc";
  }

  #updateURL() {
    const urlParams = new URLSearchParams();

    if (this.#state.currentFilter !== "all") {
      urlParams.set("filter", this.#state.currentFilter);
    }

    if (this.#state.searchQuery) {
      urlParams.set("search", this.#state.searchQuery);
    }

    if (this.#state.sortOrder !== "asc") {
      urlParams.set("sortOrder", this.#state.sortOrder);
    }

    const newURL = urlParams.toString()
      ? `${window.location.pathname}?${urlParams.toString()}`
      : window.location.pathname;

    history.replaceState(null, "", newURL);
  }

  #setupURLListener() {
    window.addEventListener("popstate", () => {
      this.#syncStateWithURL();
      this.#resetPagination();
      this.#loadTasks();
    });
  }

  // Навешивание событий
  #bindEvents() {
    this.#modals = new this.#ModalConstructor(
      document.querySelectorAll("[data-action='open-modal']")
    );

    // Категории
    document.querySelectorAll("[data-category]").forEach((item) => {
      item.addEventListener("click", () => {
        this.setFilter(item.dataset.category);
      });
    });

    // Поиск
    const searchInput = document.querySelector("#searchInput");
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener("input", (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          this.setSearchQuery(e.target.value);
        }, 300);
      });
    }

    // Форма создания задачи
    const taskForm = document.querySelector("#taskForm");
    if (taskForm) {
      taskForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this.#handleTaskFormSubmit(taskForm);
      });
    }

    // Форма редактирования задачи
    const editForm = document.querySelector("#editForm");
    if (editForm) {
      editForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this.#handleEditFormSubmit(editForm);
      });
    }

    // Сортировка
    const filterSort = document.querySelector("#filterSort");
    if (filterSort) {
      filterSort.addEventListener("click", (e) => {
        const currentSort = this.#state.sortOrder;
        if (currentSort === "asc") {
          this.setSort("desc");
        } else {
          this.setSort("asc");
        }
      });
    }
  }

  /// Работа с задачами
  async #loadTasks() {
    try {
      this.#setLoading(true);

      const params = {};
      if (this.#state.currentFilter !== "all") {
        params.filter = this.#state.currentFilter;
      }
      if (this.#state.searchQuery) {
        params.search = this.#state.searchQuery;
      }
      params.sortBy = "title";
      params.sortOrder = this.#state.sortOrder || "asc";

      // Получаем ВСЕ задачи для фильтрации/поиска
      const allTasks = await this.#API.getAllTasks(params);
      this.#state.totalTasks = allTasks.length;

      // Рассчитываем пагинацию
      const startIndex =
        (this.#state.currentPage - 1) * this.#state.tasksPerPage;
      const endIndex = startIndex + this.#state.tasksPerPage;

      // Берем только задачи для текущей страницы
      this.#state.tasks = allTasks.slice(startIndex, endIndex);

      this.#updateUI();
    } catch (error) {
      console.error("Ошибка загрузки задач:", error);
    } finally {
      this.#setLoading(false);
    }
  }

  // Обработчик формы создания задачи
  async #handleTaskFormSubmit(form) {
    try {
      this.#setLoading(true);

      const taskData = {
        title: form.querySelector("#taskTitle").value,
        description: form.querySelector("#taskDescription").value,
        deadline: form.querySelector("#taskDeadline").value,
        priority: form.querySelector("#taskPriority").value,
        category: form.querySelector("#taskCategory").value,
      };

      await this.#addTask(taskData);
      form.reset();
      this.#modals.closeAllModals();
    } catch (error) {
      console.error("Ошибка добавления задачи:", error);
    } finally {
      this.#setLoading(false);
    }
  }

  // Обработчик формы редактирования задачи
  async #handleEditFormSubmit(form) {
    try {
      this.#setLoading(true);

      if (!this.#state.currentEditTaskId) {
        console.error("ID задачи для редактирования не установлен");
        return;
      }

      const updatedTask = {
        title: form.querySelector("#taskTitle").value,
        description: form.querySelector("#taskDescription").value,
        deadline: form.querySelector("#taskDeadline").value || null,
        priority: form.querySelector("#taskPriority").value,
        category: form.querySelector("#taskCategory").value,
      };

      await this.#updateTask(this.#state.currentEditTaskId, updatedTask);

      form.reset();
      this.#modals.closeAllModals();
    } catch (error) {
      console.error("Ошибка редактирования задачи:", error);
    } finally {
      this.#setLoading(false);
    }
  }

  async #addTask(taskData) {
    try {
      const task = await this.#API.createTask(taskData);
      await this.#loadTasks();
      return task;
    } catch (error) {
      console.error("Ошибка создания задачи:", error);
      throw error;
    }
  }

  async #updateTask(taskId, taskDataNew) {
    try {
      const task = await this.#API.updateTask(taskId, taskDataNew);
      await this.#loadTasks();
      return task;
    } catch (error) {
      console.error("Ошибка обновления задачи:", error);
      throw error;
    }
  }

  async toggleTaskStatus(taskId) {
    try {
      this.#setLoading(true);
      const task = this.#state.tasks.find((t) => t.id === taskId);
      if (task) {
        const newStatus = task.status === "completed" ? "active" : "completed";
        await this.#API.updateTask(taskId, { status: newStatus });
        await this.#loadTasks();
      }
    } catch (error) {
      console.error("Ошибка обновления статуса задачи:", error);
    } finally {
      this.#setLoading(false);
    }
  }

  async deleteTask(taskId) {
    if (confirm("Вы уверены, что хотите удалить эту задачу?")) {
      try {
        this.#setLoading(true);
        await this.#API.deleteTask(taskId);
        await this.#loadTasks();
      } catch (error) {
        console.error("Ошибка удаления задачи:", error);
      } finally {
        this.#setLoading(false);
      }
    }
  }

  // Открытие модального окна для редактирования задачи
  async #editTaskFromForm(task) {
    try {
      this.#state.currentEditTaskId = task.id;

      const modal = document.querySelector("#editTaskModal");
      const form = document.querySelector("#editForm");
      const submitBtn = form.querySelector('button[type="submit"]');

      // Заполняем форму данными задачи
      form.querySelector("#taskTitle").value = task.title || "";
      form.querySelector("#taskDescription").value = task.description || "";

      if (task.deadline) {
        const deadlineDate = new Date(task.deadline);
        const formattedDeadline = deadlineDate.toISOString().slice(0, 16);
        form.querySelector("#taskDeadline").value = formattedDeadline;
      } else {
        form.querySelector("#taskDeadline").value = "";
      }

      if (task.priority) {
        form.querySelector("#taskPriority").value = task.priority;
      }

      if (task.category) {
        form.querySelector("#taskCategory").value = task.category;
      }

      // Меняем текст кнопки
      submitBtn.textContent = "Сохранить изменения";
    } catch (error) {
      console.error("Ошибка при открытии формы редактирования:", error);
    }
  }

  /// Функции для выбора данных
  async setSearchQuery(query) {
    this.#state.searchQuery = query;
    this.#updateURL();
    await this.#loadTasks();
  }

  async setFilter(filter) {
    this.#state.currentFilter = filter;
    this.#updateURL();
    await this.#loadTasks();
  }

  async setSort(sortOrder = "asc") {
    this.#state.sortOrder = sortOrder;
    this.#updateURL();
    await this.#loadTasks();
  }

  /// Для загрузки
  #setLoading(isLoading) {
    this.#state.isLoading = isLoading;
    this.#updateFormState();
    this.#updateUI();
  }

  /// Пагинация

  #resetPagination() {
    this.#state.currentPage = 1;
  }

  async #goToPage(pageNumber) {
    if (pageNumber < 1) return;

    const totalPages = Math.ceil(
      this.#state.totalTasks / this.#state.tasksPerPage
    );
    if (pageNumber > totalPages && totalPages > 0) return;

    this.#state.currentPage = pageNumber;
    this.#updateURL();
    await this.#loadTasks();
  }

  async nextPage() {
    const totalPages = Math.ceil(
      this.#state.totalTasks / this.#state.tasksPerPage
    );
    if (this.#state.currentPage < totalPages) {
      await this.#goToPage(this.#state.currentPage + 1);
    }
  }

  async prevPage() {
    if (this.#state.currentPage > 1) {
      await this.#goToPage(this.#state.currentPage - 1);
    }
  }

  /// Для рендринга
  #updateUI() {
    this.#updateFilters();
    this.#updateCounters();
    this.#updateTasksList();
    this.#updatePagination();

    this.#modals.refresh(
      document.querySelectorAll("[data-action='open-modal']")
    );
  }

  #updatePagination() {
    const paginationContainer = document.querySelector("#pagination");
    if (!paginationContainer) return;

    const totalPages = Math.ceil(
      this.#state.totalTasks / this.#state.tasksPerPage
    );

    if (totalPages <= 1) {
      paginationContainer.innerHTML = "";
      return;
    }

    let paginationHTML = `
    <div class="pagination">
      <button class="pagination-btn prev-btn ${
        this.#state.currentPage === 1 ? "disabled" : ""
      }"
              ${this.#state.currentPage === 1 ? "disabled" : ""}>
        ← Назад
      </button>

      <div class="pagination-pages">
  `;

    // Показываем номера страниц
    for (let i = 1; i <= totalPages; i++) {
      if (i === this.#state.currentPage) {
        paginationHTML += `<span class="pagination-page active">${i}</span>`;
      } else if (
        i === 1 ||
        i === totalPages ||
        Math.abs(i - this.#state.currentPage) <= 2
      ) {
        paginationHTML += `
        <button class="pagination-page page-btn" data-page="${i}">
          ${i}
        </button>
      `;
      } else if (
        (i === 2 && this.#state.currentPage > 4) ||
        (i === totalPages - 1 && this.#state.currentPage < totalPages - 3)
      ) {
        paginationHTML += `<span class="pagination-dots">...</span>`;
      }
    }

    paginationHTML += `
      </div>

      <button class="pagination-btn next-btn ${
        this.#state.currentPage === totalPages ? "disabled" : ""
      }"
              ${this.#state.currentPage === totalPages ? "disabled" : ""}>
        Вперед →
      </button>
    </div>

    <div class="pagination-info">
      Страница ${this.#state.currentPage} из ${totalPages}
      (всего задач: ${this.#state.totalTasks})
    </div>
  `;

    paginationContainer.innerHTML = paginationHTML;

    // Добавляем обработчики событий на кнопки
    const prevBtn = paginationContainer.querySelector(".prev-btn");
    const nextBtn = paginationContainer.querySelector(".next-btn");
    const pageBtns = paginationContainer.querySelectorAll(".page-btn");

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (this.#state.currentPage > 1) {
          this.#state.currentPage--;
          this.#updateURL();
          this.#loadTasks();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (this.#state.currentPage < totalPages) {
          this.#state.currentPage++;
          this.#updateURL();
          this.#loadTasks();
        }
      });
    }

    pageBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const pageNumber = parseInt(btn.dataset.page);
        this.#state.currentPage = pageNumber;
        this.#updateURL();
        this.#loadTasks();
      });
    });
  }

  #updateFormState() {
    const formElements = document.querySelectorAll(
      "input, select, textarea, button"
    );
    const actionButtons = document.querySelectorAll("[data-action]");

    formElements.forEach((element) => {
      if (element.type !== "submit" && !element.closest(".modal")) {
        element.disabled = this.#state.isLoading;
      }
    });

    actionButtons.forEach((button) => {
      button.disabled = this.#state.isLoading;
    });

    const submitButton = document.querySelector(
      '#taskForm button[type="submit"]'
    );
    if (submitButton) {
      submitButton.disabled = this.#state.isLoading;
      submitButton.textContent = this.#state.isLoading
        ? "Добавление..."
        : "Добавить задачу";
    }

    // Также обновляем кнопку в форме редактирования
    const editSubmitButton = document.querySelector(
      '#editForm button[type="submit"]'
    );
    if (
      editSubmitButton &&
      editSubmitButton.textContent !== "Добавить задачу"
    ) {
      editSubmitButton.disabled = this.#state.isLoading;
      editSubmitButton.textContent = this.#state.isLoading
        ? "Сохранение..."
        : "Сохранить изменения";
    }

    document.querySelectorAll("[data-category]").forEach((item) => {
      item.style.pointerEvents = this.#state.isLoading ? "none" : "auto";
      item.style.opacity = this.#state.isLoading ? "0.6" : "1";
    });

    const searchInput = document.querySelector("#searchInput");
    if (searchInput) {
      searchInput.disabled = this.#state.isLoading;
      searchInput.placeholder = this.#state.isLoading
        ? "Загрузка..."
        : "Поиск задач...";
    }
  }

  #updateFilters() {
    document.querySelectorAll("[data-category]").forEach((item) => {
      item.classList.toggle(
        "active",
        item.dataset.category === this.#state.currentFilter
      );
    });

    const sortSelect = document.querySelector("#sortSelect");
    if (sortSelect) {
      sortSelect.value = this.#state.sortBy;
    }

    const searchInput = document.querySelector("#searchInput");
    if (searchInput) {
      searchInput.value = this.#state.searchQuery;
    }
  }

  #updateTasksList() {
    const tasksList = document.querySelector("#tasksList");
    const template = document.querySelector("#taskTemplate");

    if (!template) return;

    tasksList.innerHTML = "";

    if (this.#state.isLoading) {
      tasksList.innerHTML = `
      <div class="tasks-empty">
        <div class="loading-spinner"></div>
        <p>Загрузка задач...</p>
      </div>
    `;
      return;
    }

    if (this.#state.tasks.length === 0) {
      tasksList.innerHTML = `
      <div class="tasks-empty">
        <p>${this.#getEmptyStateMessage()}</p>
      </div>
    `;
      return;
    }

    this.#state.tasks.forEach((task) => {
      const taskElement = template.content.cloneNode(true);
      const taskCard = taskElement.querySelector(".task-card");

      taskCard.setAttribute("data-task-id", task.id);
      taskCard.querySelector(".task-title").textContent = task.title;
      taskCard.querySelector(".task-description").textContent =
        task.description;

      const priorityElement = taskCard.querySelector(".task-priority");
      priorityElement.className = `task-priority ${task.priority}`;

      const categoryElement = taskCard.querySelector(".task-tag");
      categoryElement.textContent = this.#getCategoryName(task.category);
      categoryElement.className = `task-tag ${task.category}`;

      const dateElement = taskCard.querySelector(".task-date");
      dateElement.textContent = task.deadline
        ? new Date(task.deadline).toLocaleDateString("ru-RU")
        : "Нет срока";

      const checkbox = taskCard.querySelector('input[type="checkbox"]');
      checkbox.checked = task.status === "completed";
      checkbox.addEventListener("change", () => this.toggleTaskStatus(task.id));

      const buttonDelete = taskElement.querySelector(
        "[data-action-task='delete-task']"
      );
      const buttonEdit = taskElement.querySelector(
        "[data-action-task='edit-task']"
      );

      buttonEdit.addEventListener("click", () => {
        this.#editTaskFromForm(task);
      });

      buttonDelete.addEventListener("click", () => this.deleteTask(task.id));

      tasksList.appendChild(taskElement);
    });
  }

  #getEmptyStateMessage() {
    if (this.#state.searchQuery) {
      return "Задачи по вашему запросу не найдены";
    }

    switch (this.#state.currentFilter) {
      case "active":
        return "Нет активных задач";
      case "completed":
        return "Нет выполненных задач";
      case "failed":
        return "Нет проваленных задач";
      case "today":
        return "Нет задач на сегодня";
      case "work":
        return "Нет рабочих задач";
      case "personal":
        return "Нет личных задач";
      case "study":
        return "Нет учебных задач";
      case "health":
        return "Нет задач по здоровью";
      case "shopping":
        return "Нет задач для покупок";
      case "other":
        return "Нет других задач";
      default:
        return "Задач пока нет";
    }
  }

  #updateCounters() {
    this.#API.getAllTasks().then((allTasks) => {
      const counters = {
        all: allTasks.length,
        today: allTasks.filter((task) => this.#isToday(task.deadline)).length,
        work: allTasks.filter((task) => task.category === "work").length,
        personal: allTasks.filter((task) => task.category === "personal")
          .length,
        study: allTasks.filter((task) => task.category === "study").length,
        health: allTasks.filter((task) => task.category === "health").length,
        shopping: allTasks.filter((task) => task.category === "shopping")
          .length,
        other: allTasks.filter((task) => task.category === "other").length,
        active: allTasks.filter((task) => task.status === "active").length,
        completed: allTasks.filter((task) => task.status === "completed")
          .length,
        failed: allTasks.filter((task) => task.status === "failed").length,
      };

      Object.keys(counters).forEach((key) => {
        const element = document.querySelector(`#count-${key}`);
        if (element) {
          element.textContent = counters[key];
        }
      });
    });
  }

  #getCategoryName(category) {
    const categories = {
      work: "Работа",
      personal: "Личные",
      study: "Учёба",
      health: "Здоровье",
      shopping: "Покупки",
      other: "Другое",
    };
    return categories[category] || category;
  }

  #isToday(dateString) {
    if (!dateString) return false;
    const today = new Date().toDateString();
    const taskDate = new Date(dateString).toDateString();
    return today === taskDate;
  }
}
