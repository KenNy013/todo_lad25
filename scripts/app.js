import Modal from "./modal/index.js";
import TaskManager from "./task-manager/index.js";

class TaskAPI {
  static async getAllTasks(params = {}) {
    await new Promise((resolve) => setTimeout(resolve, 1500));

    let tasks = localStorage.getItem("tasks");
    tasks = tasks ? JSON.parse(tasks) : [];

    // Проверка на просроченные задачи
    tasks = this.#checkOverdueTasks(tasks);

    if (params.filter && params.filter !== "all") {
      tasks = this.#applyFilter(tasks, params.filter);
    }

    if (params.search) {
      tasks = this.#applySearch(tasks, params.search);
    }

    if (params.sortBy) {
      tasks = this.#applySorting(
        tasks,
        params.sortBy,
        params.sortOrder || "asc"
      );
    }

    return tasks;
  }

  static #checkOverdueTasks(tasks) {
    const now = new Date();

    return tasks.map((task) => {
      if (task.status === "active" && task.deadline) {
        const deadline = new Date(task.deadline);
        // Если дедлайн прошел и задача еще активна - помечаем как проваленную
        if (deadline < now) {
          return {
            ...task,
            status: "failed",
            updatedAt: new Date().toISOString(),
          };
        }
      }
      return task;
    });
  }

  // Остальные методы без изменений...
  static #applyFilter(tasks, filter) {
    switch (filter) {
      case "active":
        return tasks.filter((task) => task.status === "active");
      case "completed":
        return tasks.filter((task) => task.status === "completed");
      case "failed":
        return tasks.filter((task) => task.status === "failed");
      case "today":
        return tasks.filter((task) => this.#isToday(task.deadline));
      case "work":
      case "personal":
      case "study":
      case "health":
      case "shopping":
      case "other":
        return tasks.filter((task) => task.category === filter);
      default:
        return tasks;
    }
  }

  static #applySearch(tasks, query) {
    const searchTerm = query.toLowerCase().trim();
    return tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(searchTerm) ||
        task.description.toLowerCase().includes(searchTerm)
    );
  }

  static #applySorting(tasks, sortBy, sortOrder = "asc") {
    const sortedTasks = [...tasks];

    switch (sortBy) {
      case "deadline":
        return sortedTasks.sort((a, b) => {
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          const dateA = new Date(a.deadline);
          const dateB = new Date(b.deadline);
          return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
        });
      case "priority":
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        return sortedTasks.sort((a, b) => {
          const priorityA = priorityOrder[a.priority] || 0;
          const priorityB = priorityOrder[b.priority] || 0;
          return sortOrder === "asc"
            ? priorityA - priorityB
            : priorityB - priorityA;
        });
      case "title":
        return sortedTasks.sort((a, b) => {
          const compare = a.title.localeCompare(b.title);
          return sortOrder === "asc" ? compare : -compare;
        });
      case "createdAt":
      default:
        return sortedTasks.sort((a, b) => {
          const dateA = new Date(a.createdAt);
          const dateB = new Date(b.createdAt);
          return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
        });
    }
  }

  static #isToday(dateString) {
    if (!dateString) return false;
    const today = new Date().toDateString();
    const taskDate = new Date(dateString).toDateString();
    return today === taskDate;
  }

  static async createTask(taskData) {
    await new Promise((resolve) => setTimeout(resolve, 500));

    const task = {
      id: Date.now().toString(),
      ...taskData,
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const tasks = await this.getAllTasks();
    tasks.push(task);
    localStorage.setItem("tasks", JSON.stringify(tasks));

    return task;
  }

  static async updateTask(taskId, updates) {
    await new Promise((resolve) => setTimeout(resolve, 500));

    const tasks = await this.getAllTasks();
    const taskIndex = tasks.findIndex((task) => task.id === taskId);

    if (taskIndex !== -1) {
      tasks[taskIndex] = {
        ...tasks[taskIndex],
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("tasks", JSON.stringify(tasks));
      return tasks[taskIndex];
    }

    return null;
  }

  static async deleteTask(taskId) {
    await new Promise((resolve) => setTimeout(resolve, 500));

    const tasks = await this.getAllTasks();
    const filteredTasks = tasks.filter((task) => task.id !== taskId);
    localStorage.setItem("tasks", JSON.stringify(filteredTasks));

    return true;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const waitForFonts = () => {
    if (document.fonts && document.fonts.ready) {
      return document.fonts.ready;
    }
    return Promise.resolve();
  };

  Promise.all([
    waitForFonts(),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]).then(() => {
    removeSkeleton();
    initTaskManager();
  });

  function removeSkeleton() {
    const skeletonElement = document.querySelectorAll(
      '[data-effect="skeleton"]'
    );

    skeletonElement.forEach((element) => {
      if (element.classList.contains("skeleton")) {
        element.classList.remove("skeleton");
      }

      if (element.classList.contains("skeleton-body")) {
        element.classList.remove("skeleton-body");
      }
    });
  }

  function initTaskManager() {
    const taskManager = new TaskManager(TaskAPI, Modal);
  }
});
