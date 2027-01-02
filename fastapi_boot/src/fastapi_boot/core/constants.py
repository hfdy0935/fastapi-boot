from typing import Final


class PropNameConstant:
    # 启动时
    # Controller属性中use_middleware的key
    USE_MIDDLEWARE: Final[str] = 'fastapi_boot__use_middleware_prop_name'
    # endpoint record or Prefix record的key，用于收集路由endpoint和注册MCP
    CONTROLLER_ROUTE_RECORD: Final[str] = (
        'fastapi_boot__controller_route_record_prop_name'
    )

    # 请求时
    # use_dep添加的依赖在endpoint中的参数名前缀
    USE_DEP_PARAM_PREFIX_IN_ENDPOINT: Final[str] = (
        'fastapi_boot__use_dep_param_prefix_in_endpoint'
    )


class APPTaskIDConstant:
    MOUNT_ROUTE_MCP = 'fastapi_boot--mount_mcp'
