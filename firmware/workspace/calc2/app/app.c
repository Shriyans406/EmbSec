/* Application code for project "calc2".
 * The harness firmware calls app_init() once, app_tick() about every millisecond (keep it short!)
 * and app_command() for every request line of the form  APP <args>.
 * See firmware/harness/src/app_api.h for the rules.
 */
#include <stdio.h>
#include <string.h>
#include <stdlib.h> // For strtol
#include <limits.h> // For INT_MAX, INT_MIN

#include "app_api.h"

void app_init(void) {
}

void app_tick(void) {
}

// Helper function to parse a long integer from a string
// Returns 0 on success, APP_ERR_ARGS on failure
static int parse_long(const char *s, long *val) {
    char *endptr;
    long temp_val = strtol(s, &endptr, 10);

    // Check for conversion errors
    if (endptr == s || *endptr != '\0') {
        return APP_ERR_ARGS; // Not a valid number
    }

    // Check for range errors (outside 32-bit signed integer range)
    if (temp_val > INT_MAX || temp_val < INT_MIN) {
        return APP_ERR_ARGS; // Out of 32-bit signed integer range
    }
    *val = temp_val;
    return APP_OK;
}


int app_command(const char *args, char *out, size_t cap) {
    // Using a fixed-size buffer instead of VLA to avoid SEC011 finding.
    // Assuming max command length is reasonable, e.g., 255 characters + null terminator.
    char args_copy[256]; 
    strncpy(args_copy, args, sizeof(args_copy) - 1);
    args_copy[sizeof(args_copy) - 1] = '\0'; // Ensure null termination

    char *token = strtok(args_copy, " ");
    if (token == NULL) {
        snprintf(out, cap, "missing command");
        return APP_ERR_ARGS;
    }

    const char *command = token;
    long a, b;
    int parse_result;

    // Parse first argument
    token = strtok(NULL, " ");
    if (token == NULL) {
        snprintf(out, cap, "missing first argument");
        return APP_ERR_ARGS;
    }
    parse_result = parse_long(token, &a);
    if (parse_result != APP_OK) {
        snprintf(out, cap, "invalid first argument");
        return parse_result;
    }

    // Parse second argument
    token = strtok(NULL, " ");
    if (token == NULL) {
        snprintf(out, cap, "missing second argument");
        return APP_ERR_ARGS;
    }
    parse_result = parse_long(token, &b);
    if (parse_result != APP_OK) {
        snprintf(out, cap, "invalid second argument");
        return parse_result;
    }

    // Check for extra arguments
    token = strtok(NULL, " ");
    if (token != NULL) {
        snprintf(out, cap, "too many arguments");
        return APP_ERR_ARGS;
    }


    if (strcmp(command, "ADD") == 0) {
        // Check for overflow/underflow
        // a + b > INT_MAX  =>  b > INT_MAX - a (for b > 0)
        // a + b < INT_MIN  =>  b < INT_MIN - a (for b < 0)
        if ((b > 0 && a > INT_MAX - b) || (b < 0 && a < INT_MIN - b)) {
            snprintf(out, cap, "addition overflow/underflow");
            return APP_ERR_RANGE;
        }
        long result = a + b;
        snprintf(out, cap, "sum=%ld", result);
        return APP_OK;
    } else if (strcmp(command, "MUL") == 0) {
        // Check for overflow/underflow
        if (a == 0 || b == 0) {
            snprintf(out, cap, "product=0");
            return APP_OK;
        }

        // Special case: INT_MIN * -1 results in overflow
        if ((a == INT_MIN && b == -1) || (b == INT_MIN && a == -1)) {
            snprintf(out, cap, "multiplication overflow");
            return APP_ERR_RANGE;
        }

        // Check for general overflow/underflow
        // Expected positive result: (a > 0 && b > 0) || (a < 0 && b < 0)
        if ((a > 0 && b > 0) || (a < 0 && b < 0)) {
            // Check for positive overflow
            if (a > 0) { // a > 0, b > 0
                if (a > INT_MAX / b) {
                    snprintf(out, cap, "multiplication overflow");
                    return APP_ERR_RANGE;
                }
            } else { // a < 0, b < 0
                // Check if a * b > INT_MAX.
                // This is equivalent to checking if a < INT_MAX / b (since b is negative, dividing by b flips the inequality sign).
                if (a < INT_MAX / b) {
                    snprintf(out, cap, "multiplication overflow");
                    return APP_ERR_RANGE;
                }
            }
        } else { // Expected negative result: (a > 0 && b < 0) || (a < 0 && b > 0)
            // Check for negative underflow
            if (a > 0) { // a > 0, b < 0
                // Check if a * b < INT_MIN.
                // This is equivalent to checking if b < INT_MIN / a (since a is positive).
                if (b < INT_MIN / a) {
                    snprintf(out, cap, "multiplication underflow");
                    return APP_ERR_RANGE;
                }
            } else { // a < 0, b > 0
                // Check if a * b < INT_MIN.
                // This is equivalent to checking if a < INT_MIN / b (since b is positive).
                if (a < INT_MIN / b) {
                    snprintf(out, cap, "multiplication underflow");
                    return APP_ERR_RANGE;
                }
            }
        }
        
        long result = a * b;
        snprintf(out, cap, "product=%ld", result);
        return APP_OK;
    } else if (strcmp(command, "DIV") == 0) {
        if (b == 0) {
            snprintf(out, cap, "division by zero");
            return APP_ERR_RANGE;
        }
        // Special case: INT_MIN / -1 overflows
        if (a == INT_MIN && b == -1) {
            snprintf(out, cap, "division overflow");
            return APP_ERR_RANGE;
        }
        long result = a / b;
        snprintf(out, cap, "quotient=%ld", result);
        return APP_OK;
    } else {
        snprintf(out, cap, "unknown command '%s'", command);
        return APP_ERR_ARGS;
    }
}
