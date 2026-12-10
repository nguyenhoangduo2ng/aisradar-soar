"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

export type Locale = "vi" | "en";

const STORAGE_KEY = "aisradar.locale";
const localeListeners = new Set<() => void>();
let currentLocale: Locale = "vi";

const messages = {
  vi: {
    appName: "AISRadar",
    appDescription: "Không gian điều phối an ninh",
    workspace: "Không gian làm việc",
    dashboard: "Tổng quan",
    workflowsTitle: "Workflows",
    workflowsDescription: "Tìm kiếm, lọc và quản lý các workflow.",
    triggersTitle: "Triggers",
    triggersDescription: "Danh sách webhook và lịch chạy hiện có.",
    triggersLoading: "Đang tải danh sách triggers...",
    webhooksTitle: "Webhooks",
    schedulesTitle: "Schedules",
    triggerName: "Tên",
    triggerWorkflow: "Workflow",
    triggerEnvironment: "Môi trường",
    triggerStatus: "Trạng thái",
    triggerUrl: "URL đã che",
    triggerFrequency: "Tần suất",
    noWebhooks: "Chưa có webhook.",
    noSchedules: "Chưa có lịch chạy.",
    droppedTriggerEntries: "Phần tử không hợp lệ đã bỏ",
    unreadableWorkflows: "{count} workflow không đọc được",
    triggerLoadError: "Không thể tải danh sách triggers.",
    triggerFormatError: "Dữ liệu triggers không đúng định dạng.",
    approvalsTitle: "Chờ duyệt",
    approvalsDescription: "Các lượt chạy đang chờ thao tác tiếp theo.",
    approvalsReadOnlyNote: "Bản này chỉ hiển thị danh sách; chưa có nút duyệt hoặc từ chối.",
    approvalWorkflow: "Workflow",
    approvalExecutionId: "Mã lượt chạy",
    approvalStartedAt: "Bắt đầu",
    approvalDetails: "Mở lượt chạy",
    noApprovals: "Không có lượt chạy nào đang chờ duyệt.",
    approvalsLoading: "Đang tải danh sách chờ duyệt...",
    approvalsLoadError: "Không thể tải danh sách chờ duyệt.",
    approvalsFormatError: "Dữ liệu chờ duyệt không đúng định dạng.",
    createWorkflow: "Tạo workflow",
    createWorkflowTitle: "Tạo workflow trống",
    createWorkflowDescription: "Nhập tên cho workflow mới.",
    creatingWorkflow: "Đang tạo...",
    workflowName: "Tên workflow",
    workflowNamePlaceholder: "Nhập tên workflow",
    searchWorkflows: "Tìm theo tên workflow",
    workflowStatus: "Trạng thái",
    workflowTag: "Thẻ",
    workflowTags: "Thẻ",
    allStatuses: "Tất cả trạng thái",
    allTags: "Tất cả thẻ",
    sortWorkflows: "Sắp xếp",
    sortByName: "Tên",
    sortByUpdated: "Ngày sửa",
    lastUpdated: "Sửa đổi",
    actions: "Thao tác",
    openEditor: "Mở trình soạn",
    deleteWorkflow: "Xóa",
    deleteWorkflowTitle: "Xóa workflow?",
    deleteWorkflowConfirmation: "Bạn có chắc muốn xóa workflow này không?",
    deletingWorkflow: "Đang xóa...",
    cancel: "Hủy",
    droppedWorkflowEntries: "Phần tử không hợp lệ đã bỏ",
    workflowListLoading: "Đang tải danh sách workflow...",
    workflowLoadError: "Không thể tải danh sách workflow.",
    workflowFormatError: "Dữ liệu danh sách workflow không đúng định dạng.",
    workflowCreateFailed: "Không thể tạo workflow.",
    workflowDeleteFailed: "Không thể xóa workflow.",
    executionHistory: "Lịch sử chạy",
    executionHistoryTitle: "Lịch sử chạy",
    executionDetailsTitle: "Chi tiết lượt chạy",
    executionLoadError: "Không thể tải lịch sử chạy.",
    executionFormatError: "Dữ liệu lịch sử chạy không đúng định dạng.",
    executionNotFound: "Không tìm thấy lượt chạy này trong danh sách.",
    noExecutions: "Workflow chưa có lượt chạy nào.",
    executionStartedAt: "Bắt đầu",
    executionDuration: "Thời lượng",
    executionStatus: "Trạng thái",
    executionActions: "Số action",
    viewExecution: "Chi tiết",
    workflowNameUnavailable: "Không xác định được tên workflow; không thể chạy workflow.",
    runWorkflow: "Chạy",
    runWorkflowTitle: "Chạy workflow?",
    runWorkflowConfirmation: "Xác nhận chạy workflow này:",
    executionArgumentLabel: "Tham số JSON (tùy chọn)",
    executionArgumentHelp: "Nhập JSON hợp lệ, tối đa 10 KB. Để trống nếu không có tham số.",
    executionArgumentInvalidJson: "JSON không hợp lệ.",
    executionArgumentTooLarge: "JSON vượt quá giới hạn 10 KB.",
    startingWorkflow: "Đang chạy...",
    workflowRunError: "Không thể bắt đầu workflow.",
    cancelExecution: "Hủy lượt chạy",
    cancelingExecution: "Đang gửi yêu cầu hủy...",
    cancelExecutionConfirmation: "Bạn có chắc muốn hủy lượt chạy của workflow",
    executionCancelError: "Không thể hủy lượt chạy.",
    actionResultsTitle: "Kết quả từng action",
    noActionResults: "Không có kết quả action trong dữ liệu lượt chạy.",
    executionResultTruncated: "Kết quả đã cắt (tối đa 2000 ký tự).",
    executionTrackingTimedOut: "Đã dừng theo dõi sau 2 phút.",
    droppedRunEntries: "Lượt chạy không hợp lệ đã bỏ",
    noWorkflows: "Chưa có workflow nào.",
    noWorkflowMatches: "Không tìm thấy workflow phù hợp.",
    preview: "Bản xem trước",
    dashboardTitle: "Tổng quan",
    metricExecutions: "Tổng lượt chạy",
    metricSuccessfulExecutions: "Lượt chạy thành công",
    metricWorkflows: "Workflow",
    metricApps: "Ứng dụng",
    executionsByDay: "Lượt chạy theo ngày",
    recentExecutionDays: "Các ngày gần nhất",
    executionDate: "Ngày",
    executionCount: "Số lượt chạy",
    dashboardLoading: "Đang tải dữ liệu tổng quan...",
    noData: "Không có dữ liệu",
    noChartData: "Không có dữ liệu lượt chạy.",
    noExecutionEntries: "Không có ngày nào để hiển thị.",
    zeroExecutionValues: "Tất cả giá trị lượt chạy đều bằng 0.",
    droppedExecutionEntries: "Entry không hợp lệ đã bỏ",
    dashboardLoadError: "Không thể tải dữ liệu tổng quan. Hãy thử lại.",
    dashboardFormatError: "Dữ liệu không đúng định dạng.",
    apiShapeTitle: "Cấu trúc phản hồi API (chỉ môi trường phát triển)",
    apiShapeLoading: "Đang tải cấu trúc phản hồi...",
    apiShapeLoadError: "Không thể kiểm tra cấu trúc phản hồi.",
    language: "Ngôn ngữ",
    themeLight: "Chuyển sang giao diện sáng",
    themeDark: "Chuyển sang giao diện tối",
    account: "Tài khoản",
    signOut: "Đăng xuất",
    signingOut: "Đang đăng xuất...",
    openNavigation: "Mở điều hướng",
    closeNavigation: "Đóng điều hướng",
    signIn: "Đăng nhập",
    signInTitle: "Chào mừng trở lại",
    signInDescription: "Đăng nhập để tiếp tục tới không gian điều phối AISRadar.",
    username: "Tên đăng nhập",
    password: "Mật khẩu",
    usernamePlaceholder: "Nhập tên đăng nhập",
    passwordPlaceholder: "Nhập mật khẩu",
    signInButton: "Đăng nhập",
    signingIn: "Đang đăng nhập...",
    sessionChecking: "Đang kiểm tra phiên đăng nhập...",
    sessionUnavailable: "Không thể kiểm tra phiên. Hãy thử lại.",
    retry: "Thử lại",
    loginFailed: "Đăng nhập không thành công. Hãy kiểm tra thông tin và thử lại.",
    connectionError: "Không thể kết nối tới dịch vụ. Hãy thử lại.",
    requestFailed: "Đã xảy ra lỗi khi xử lý yêu cầu. Hãy thử lại.",
    unsupportedAuth: "Chưa hỗ trợ ở bản này.",
    logoutRequestFailed: "Không thể gửi yêu cầu đăng xuất.",
    logoutUnconfirmed: "Chưa xác nhận được trạng thái đăng xuất. Phiên vẫn đang hoạt động.",
    securityOperations: "Điều phối an ninh, rõ ràng và tập trung.",
    securityOperationsDescription:
      "Một không gian làm việc thống nhất cho đội ngũ vận hành an ninh.",
    privacyNote: "Phiên đăng nhập được quản lý an toàn qua cookie của máy chủ.",
  },
  en: {
    appName: "AISRadar",
    appDescription: "Security operations workspace",
    workspace: "Workspace",
    dashboard: "Dashboard",
    workflowsTitle: "Workflows",
    workflowsDescription: "Search, filter, and manage workflows.",
    triggersTitle: "Triggers",
    triggersDescription: "Existing webhooks and scheduled runs.",
    triggersLoading: "Loading triggers...",
    webhooksTitle: "Webhooks",
    schedulesTitle: "Schedules",
    triggerName: "Name",
    triggerWorkflow: "Workflow",
    triggerEnvironment: "Environment",
    triggerStatus: "Status",
    triggerUrl: "Masked URL",
    triggerFrequency: "Frequency",
    noWebhooks: "No webhooks yet.",
    noSchedules: "No schedules yet.",
    droppedTriggerEntries: "Invalid entries dropped",
    unreadableWorkflows: "{count} workflows could not be read",
    triggerLoadError: "Unable to load triggers.",
    triggerFormatError: "The trigger data has an invalid format.",
    approvalsTitle: "Approvals",
    approvalsDescription: "Runs waiting for the next action.",
    approvalsReadOnlyNote: "This version is read-only; approval and rejection controls are not available.",
    approvalWorkflow: "Workflow",
    approvalExecutionId: "Execution ID",
    approvalStartedAt: "Started",
    approvalDetails: "Open execution",
    noApprovals: "There are no runs waiting for approval.",
    approvalsLoading: "Loading pending approvals...",
    approvalsLoadError: "Unable to load pending approvals.",
    approvalsFormatError: "The pending approval data has an invalid format.",
    createWorkflow: "Create workflow",
    createWorkflowTitle: "Create an empty workflow",
    createWorkflowDescription: "Enter a name for the new workflow.",
    creatingWorkflow: "Creating...",
    workflowName: "Workflow name",
    workflowNamePlaceholder: "Enter a workflow name",
    searchWorkflows: "Search workflow names",
    workflowStatus: "Status",
    workflowTag: "Tag",
    workflowTags: "Tags",
    allStatuses: "All statuses",
    allTags: "All tags",
    sortWorkflows: "Sort",
    sortByName: "Name",
    sortByUpdated: "Last modified",
    lastUpdated: "Modified",
    actions: "Actions",
    openEditor: "Open editor",
    deleteWorkflow: "Delete",
    deleteWorkflowTitle: "Delete workflow?",
    deleteWorkflowConfirmation: "Are you sure you want to delete this workflow?",
    deletingWorkflow: "Deleting...",
    cancel: "Cancel",
    droppedWorkflowEntries: "Invalid entries dropped",
    workflowListLoading: "Loading workflows...",
    workflowLoadError: "Unable to load workflows.",
    workflowFormatError: "The workflow list has an invalid format.",
    workflowCreateFailed: "Unable to create the workflow.",
    workflowDeleteFailed: "Unable to delete the workflow.",
    executionHistory: "Run history",
    executionHistoryTitle: "Run history",
    executionDetailsTitle: "Execution details",
    executionLoadError: "Unable to load run history.",
    executionFormatError: "The run history data has an invalid format.",
    executionNotFound: "This execution was not found in the list.",
    noExecutions: "This workflow has no runs yet.",
    executionStartedAt: "Started",
    executionDuration: "Duration",
    executionStatus: "Status",
    executionActions: "Actions",
    viewExecution: "Details",
    workflowNameUnavailable: "The workflow name is unavailable; the workflow cannot be run.",
    runWorkflow: "Run",
    runWorkflowTitle: "Run workflow?",
    runWorkflowConfirmation: "Confirm running this workflow:",
    executionArgumentLabel: "JSON arguments (optional)",
    executionArgumentHelp: "Enter valid JSON, up to 10 KB. Leave blank for no arguments.",
    executionArgumentInvalidJson: "The JSON is invalid.",
    executionArgumentTooLarge: "The JSON exceeds the 10 KB limit.",
    startingWorkflow: "Starting...",
    workflowRunError: "Unable to start the workflow.",
    cancelExecution: "Cancel run",
    cancelingExecution: "Sending cancellation...",
    cancelExecutionConfirmation: "Are you sure you want to cancel the run for workflow",
    executionCancelError: "Unable to cancel the run.",
    actionResultsTitle: "Action results",
    noActionResults: "No action results are available in this execution.",
    executionResultTruncated: "Result truncated (2000 characters maximum).",
    executionTrackingTimedOut: "Tracking stopped after 2 minutes.",
    droppedRunEntries: "Invalid executions dropped",
    noWorkflows: "There are no workflows yet.",
    noWorkflowMatches: "No workflows match your filters.",
    preview: "Preview",
    dashboardTitle: "Dashboard",
    metricExecutions: "Total executions",
    metricSuccessfulExecutions: "Successful executions",
    metricWorkflows: "Workflows",
    metricApps: "Apps",
    executionsByDay: "Executions by day",
    recentExecutionDays: "Recent days",
    executionDate: "Date",
    executionCount: "Executions",
    dashboardLoading: "Loading dashboard data...",
    noData: "No data",
    noChartData: "No execution data.",
    noExecutionEntries: "There are no days to display.",
    zeroExecutionValues: "All execution values are zero.",
    droppedExecutionEntries: "Invalid entries dropped",
    dashboardLoadError: "Unable to load dashboard data. Please try again.",
    dashboardFormatError: "Data format is invalid.",
    apiShapeTitle: "API response shapes (development only)",
    apiShapeLoading: "Loading response structures...",
    apiShapeLoadError: "Unable to inspect response structures.",
    language: "Language",
    themeLight: "Switch to light theme",
    themeDark: "Switch to dark theme",
    account: "Account",
    signOut: "Sign out",
    signingOut: "Signing out...",
    openNavigation: "Open navigation",
    closeNavigation: "Close navigation",
    signIn: "Sign in",
    signInTitle: "Welcome back",
    signInDescription: "Sign in to continue to your AISRadar workspace.",
    username: "Username",
    password: "Password",
    usernamePlaceholder: "Enter your username",
    passwordPlaceholder: "Enter your password",
    signInButton: "Sign in",
    signingIn: "Signing in...",
    sessionChecking: "Checking your session...",
    sessionUnavailable: "Unable to verify your session. Please try again.",
    retry: "Try again",
    loginFailed: "Sign in failed. Check your credentials and try again.",
    connectionError: "Unable to connect to the service. Please try again.",
    requestFailed: "The request could not be completed. Please try again.",
    unsupportedAuth: "Not supported in this version yet.",
    logoutRequestFailed: "Unable to send the sign-out request.",
    logoutUnconfirmed: "Sign-out could not be confirmed. Your session is still active.",
    securityOperations: "Security operations, clear and focused.",
    securityOperationsDescription: "A unified workspace for security operations teams.",
    privacyNote: "Your session is managed securely through server cookies.",
  },
} as const;

export type MessageKey = keyof (typeof messages)["vi"];

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function subscribeToLocale(onChange: () => void) {
  localeListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    localeListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getLocaleSnapshot(): Locale {
  try {
    const savedLocale = window.localStorage.getItem(STORAGE_KEY);
    if (savedLocale === "vi" || savedLocale === "en") {
      currentLocale = savedLocale;
    }
  } catch (error) {
    console.error("Unable to read the saved AISRadar language preference.", error);
  }
  return currentLocale;
}

function getServerLocaleSnapshot(): Locale {
  return "vi";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeToLocale, getLocaleSnapshot, getServerLocaleSnapshot);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    currentLocale = nextLocale;
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch (error) {
      console.error("Unable to save the AISRadar language preference.", error);
    }
    localeListeners.forEach((listener) => listener());
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key) => messages[locale][key],
    }),
    [locale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider.");
  }
  return context;
}
