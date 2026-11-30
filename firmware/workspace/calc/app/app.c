
#include "app_api.h"
#include <stdio.h>
#include <string.h>
#include <stdlib.h> // For atoi

void app_init(void) {
    // Initialize GPIOs, etc.
}

void app_tick(void) {
    // This is called about every 1ms.
    // It must return quickly.
}

int app_command(const char *args, char *out, size_t cap) {
    char cmd[16];
    int a, b;

    if (sscanf(args, "%15s %d %d", cmd, &a, &b) == 3) {
        if (strcmp(cmd, "ADD") == 0) {
            snprintf(out, cap, "sum=%d", a + b);
            return APP_OK;
        } else if (strcmp(cmd, "MUL") == 0) {
            snprintf(out, cap, "product=%d", a * b);
            return APP_OK;
        }
    }
    // If command not recognized or sscanf failed
    return APP_ERR_ARGS;
}
