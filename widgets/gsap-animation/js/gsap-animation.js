/*
    ioBroker.vis gsap-animation Widget-Set

    version: "0.0.1"

    Copyright 2025 gokturk413 gokturk413@gmail.com
*/
"use strict";

/* global $, vis, systemDictionary */

if (vis.editMode) {
    // Add words for basic widgets
    $.extend(true, systemDictionary, {
        'targetElementId': {'en': 'Target Element ID', 'de': 'Ziel-Element-ID', 'ru': 'ID целевого элемента', 'pt': 'ID do elemento alvo', 'nl': 'Doel element ID', 'fr': 'ID de l\'élément cible', 'it': 'ID elemento di destinazione', 'es': 'ID del elemento objetivo', 'pl': 'ID elementu docelowego', 'uk': 'ID цільового елемента', 'zh-cn': '目标元素ID'},
        'animationType': {'en': 'Animation Type', 'de': 'Animationstyp', 'ru': 'Тип анимации', 'pt': 'Tipo de animação', 'nl': 'Animatie type', 'fr': 'Type d\'animation', 'it': 'Tipo di animazione', 'es': 'Tipo de animación', 'pl': 'Typ animacji', 'uk': 'Тип анімації', 'zh-cn': '动画类型'},
        'animationEffect': {'en': 'Animation Effect', 'de': 'Animationseffekt', 'ru': 'Эффект анимации', 'pt': 'Efeito de animação', 'nl': 'Animatie effect', 'fr': 'Effet d\'animation', 'it': 'Effetto animazione', 'es': 'Efecto de animación', 'pl': 'Efekt animacji', 'uk': 'Ефект анімації', 'zh-cn': '动画效果'}
    });
}

vis.binds['gsap-animation'] = {
    version: '0.0.1',
    showVersion: function () {
        if (vis.binds['gsap-animation'].version) {
            console.log('Version gsap-animation: ' + vis.binds['gsap-animation'].version);
            vis.binds['gsap-animation'].version = null;
        }
    },
    createWidget: function (widgetID, view, data, style) {
        var $div = $('#' + widgetID);
        // if nothing found => wait
        if (!$div.length) {
            return setTimeout(function () {
                vis.binds['gsap-animation'].createWidget(widgetID, view, data, style);
            }, 100);
        }

        // Store widget instance in vis.widgets
        if (!vis.widgets[widgetID]) {
            vis.widgets[widgetID] = {};
        }
        
        // Initialize widget properties
        vis.widgets[widgetID].currentTween = null;
        vis.widgets[widgetID].currentStatus = 'stopped';
        vis.widgets[widgetID].data = data;

        var currentTween = null;
        var currentStatus = 'stopped';
        var $statusText = $div.find('.status-text');
        var subscribedOids = [];

        // Track active control states
        var activeControls = {
            play: false,
            pause: false,
            resume: false,
            stop: false,
            reverse: false
        };

        // Function to activate a control
        function activateControl(controlType) {
            // Reset all controls
            Object.keys(activeControls).forEach(key => {
                activeControls[key] = false;
            });
            
            // Activate the requested control
            activeControls[controlType] = true;
            console.log('Activated control:', controlType);
            console.log('Active controls state:', activeControls);
            return true;
        }

        // Function to subscribe to OID
        function subscribe(oid) {
            if (!oid) return;
            
            if (!vis.states.attr(oid + '.val')) {
                console.log('Subscribing to OID:', oid);
                vis.conn.subscribe(oid);
            }
            subscribedOids.push(oid);
        }

        function subscribeToControlOids() {
            // Subscribe to all control OIDs
            if (data.playOid) subscribe(data.playOid);
            if (data.pauseOid) subscribe(data.pauseOid);
            if (data.resumeOid) subscribe(data.resumeOid);
            if (data.stopOid) subscribe(data.stopOid);
            if (data.reverseOid) subscribe(data.reverseOid);
        }

        // Function to update animation status
        function updateStatus(status) {
            currentStatus = status;
            $statusText.text(status.charAt(0).toUpperCase() + status.slice(1));
        }

        // Function to get current OID value
        function getOidValue(oid) {
            if (!oid) return undefined;
            return vis.states.attr(oid + '.val');
        }

        // Function to bind OID and initialize value
        function initializeOidBinding(oid, onChange) {
            if (!oid) return;
            
            console.log('Initializing binding for OID:', oid);
            
            // Subscribe to OID
            subscribe(oid);
            
            // Bind to value changes
            vis.states.bind(oid + '.val', function(e, newVal, oldVal) {
                console.log('OID value changed:', { 
                    oid, 
                    newVal,
                    oldVal,
                    widget: widgetID
                });
                if (newVal !== undefined) {
                    onChange(newVal);
                }
            });
            
            // Get initial value using socket directly for startup
            vis.conn.getStates([oid], function(err, states) {
                if (!err && states && states[oid]) {
                    console.log('Initial socket state:', {
                        oid,
                        value: states[oid].val,
                        widget: widgetID
                    });
                    onChange(states[oid].val);
                }
            });
        }

        // Function to register a control condition for an OID
        function registerControlCondition(oid, controlType, condition, compareValue, action) {
            if (!oidControlConditions[oid]) {
                oidControlConditions[oid] = [];
            }
            
            oidControlConditions[oid].push({
                controlType,
                condition,
                compareValue,
                action
            });
            
            console.log('Registered control condition:', {
                oid,
                controlType,
                condition,
                compareValue
            });
        }

        // Function to check all conditions for an OID value
        function checkOidConditions(oid, newVal) {
            if (!oidControlConditions[oid]) return;
            
            console.log('Checking conditions for OID:', {
                oid,
                newVal,
                conditions: oidControlConditions[oid]
            });
            
            // Check each control condition
            oidControlConditions[oid].forEach(control => {
                const conditionMet = checkCondition(newVal, control.condition, control.compareValue);
                
                console.log('Condition check result:', {
                    controlType: control.controlType,
                    newVal,
                    condition: control.condition,
                    compareValue: control.compareValue,
                    conditionMet
                });
                
                if (conditionMet) {
                    console.log('Condition met for:', control.controlType);
                    // In view mode, allow automatic animations
                    if (!vis.editMode) {
                        if (activateControl(control.controlType)) {
                            control.action();
                        }
                    } else {
                        console.log('Animation condition met but skipped in edit mode');
                    }
                }
            });
        }

        // Function to bind OID and initialize value
        function bindControlOid(oid, condition, compareValue, action, controlType) {
            if (!oid) return;
            
            console.log('Binding control OID:', { oid, condition, compareValue, controlType });
            
            // Register this control condition
            registerControlCondition(oid, controlType, condition, compareValue, action);
            
            // Only bind the OID once for value changes
            if (!oidControlConditions[oid].initialized) {
                function handleValueChange(newVal) {
                    console.log('OID value changed:', { 
                        oid, 
                        newVal,
                        activeControls: {...activeControls}
                    });
                    
                    // Check all conditions for this OID
                    checkOidConditions(oid, newVal);
                }
                
                // Initialize binding
                initializeOidBinding(oid, handleValueChange);
                oidControlConditions[oid].initialized = true;
            }
        }

        // Store timeline for smooth animations
        var timeline = null;
        
        // Function to start animation
        function startAnimation(value, isButtonClick = false) {
            // In edit mode, only allow animations from button clicks
            if (vis.editMode && !isButtonClick) {
                console.log('Automatic animation disabled in edit mode');
                return;
            }

            // In view mode, allow both automatic and button-triggered animations
            if (!vis.editMode || isButtonClick) {
                console.log('Starting animation with value:', value);
                
                // Kill existing animation
                if (currentTween) {
                    currentTween.kill();
                }

                const $target = $('#' + data.targetElementId);
                if (!$target.length) {
                    console.error('Target element not found:', data.targetElementId);
                    return;
                }

                // Special handling for morphSVG
                if (data.animationEffect === 'morphSVG' && data.svgAttribute === 'd') {
                    try {
                        console.log('Creating MorphSVG animation for:', $target[0]);
                        
                        // Ensure target is a path
                        if ($target[0].tagName.toLowerCase() !== 'path') {
                            console.error('MorphSVG requires a path element');
                            return;
                        }

                        // Get current and target paths
                        const currentPath = $target.attr('d');
                        const targetPath = data.valueTo || value;
                        
                        console.log('Current path:', currentPath);
                        console.log('Target path:', targetPath);

                        if (!targetPath) {
                            console.error('No target path provided');
                            return;
                        }

                        // Create the tween
                        currentTween = gsap.to($target[0], {
                            duration: parseFloat(data.duration) || 1,
                            morphSVG: targetPath,
                            ease: data.ease || 'none',
                            repeat: parseFloat(data.repeat) || 0,
                            yoyo: data.yoyo === true
                        });

                        console.log('MorphSVG tween created:', currentTween);
                    } catch (error) {
                        console.error('Error creating MorphSVG animation:', error);
                        return;
                    }
                } 
                // Motion path animation
                else if (data.animationEffect === 'motionPath') {
                    try {
                        console.log('Creating MotionPath animation');
                        
                        // Get the path element
                        const $path = $('#' + data.pathId);
                        if (!$path.length) {
                            console.error('Path element not found:', data.pathId);
                            return;
                        }

                        // Get the target element
                        const $target = $('#' + data.targetElementId);
                        if (!$target.length) {
                            console.error('Target element not found:', data.targetElementId);
                            return;
                        }

                        console.log('Path element:', $path[0]);
                        console.log('Target element:', $target[0]);

                        // Create the motion path animation
                        currentTween = gsap.to($target[0], {
                            duration: parseFloat(data.duration) || 1,
                            ease: data.ease || 'none',
                            repeat: parseFloat(data.repeat) || 0,
                            yoyo: data.yoyo === true,
                            motionPath: {
                                path: '#' + data.pathId,
                                align: data.alignToPath === true ? '#' + data.pathId : false,
                                autoRotate: data.orientToPath === true,
                                alignOrigin: [0.5, 0.5],
                                start: data.valueFrom ? parseFloat(data.valueFrom) / 100 : 0,
                                end: data.valueTo ? parseFloat(data.valueTo) / 100 : 1
                            }
                        });

                        console.log('MotionPath tween created:', currentTween);
                    } catch (error) {
                        console.error('Error creating MotionPath animation:', error);
                        return;
                    }
                } else {
                    // Handle other animations normally
                    const config = createAnimationConfig(value);
                    console.log('Animation config:', config);
                    
                    // Handle other animations normally
                    currentTween = gsap.to($target[0], config);
                }

                // Store and play animation
                if (currentTween) {
                    vis.widgets[widgetID].currentTween = currentTween;
                    console.log('Playing animation:', currentTween);
                    currentTween.play();
                    updateStatus('playing');
                } else {
                    console.error('Failed to create animation');
                }
            }
        }

        // Helper function to get animation value
        function getAnimationValue(value, defaultValue) {
            // Handle boolean values for animation
            const normalizedValue = normalizeBooleanValue(value);
            if (typeof normalizedValue === 'boolean') {
                return normalizedValue;
            }

            // For other values, try to parse as number
            if (value === undefined || value === '') {
                return defaultValue;
            }
            const parsed = parseFloat(value);
            if (!isNaN(parsed)) {
                return parsed;
            }
            return value;
        }

        // Helper function to get easing value
        function getEasing() {
            const ease = data.ease || 'power1.inOut';
            return ease === 'none' ? 'none' : ease;
        }

        // Helper function to get color value
        function getColorValue(isEnd) {
            if (isEnd) {
                return data.fillColorTo || '#ff0000';
            }
            return data.fillColorFrom || '#000000';
        }

        // Helper function to format transform origin value
        function formatTransformValue(value) {
            if (['0', '50', '100'].includes(value)) {
                return value + '%';
            }
            return value;
        }

        // Helper function to get transform origin
        function getTransformOrigin() {
            const x = formatTransformValue(data.transformOriginX || 'center');
            const y = formatTransformValue(data.transformOriginY || 'center');
            const z = data.transformOriginZ || '0';
            return `${x} ${y} ${z}`;
        }

        // Function to create animation configuration
        function createAnimationConfig(value) {
            console.log('Creating animation config with value:', value);
            
            // Normalize the input value
            const normalizedValue = normalizeBooleanValue(value);
            console.log('Normalized value:', normalizedValue);
            
            var config = {
                duration: parseFloat(data.duration) || 1,
                ease: getEasing(),
                paused: true,
                repeat: parseFloat(data.repeat) || 0,
                yoyo: data.yoyo === true
            };

            console.log('Using easing:', config.ease);

            // For boolean values, we'll use 0 and 1 for numeric properties
            const booleanToNumber = typeof normalizedValue === 'boolean' ? 
                (normalizedValue ? 1 : 0) : normalizedValue;

            if (data.animationEffect) {
                console.log('Animation effect:', data.animationEffect);
                switch (data.animationEffect) {
                    case 'rotation':
                        // Use valueTo from editor if available, otherwise use the OID value
                        config.rotation = data.valueTo ? 
                            parseFloat(data.valueTo) : 
                            (typeof value === 'string' ? parseFloat(value) : 0);
                        
                        // If valueFrom is specified, use it as the starting rotation
                        if (data.valueFrom) {
                            config.startAt = {
                                rotation: parseFloat(data.valueFrom)
                            };
                        }

                        // Set transform origin
                        config.transformOrigin = getTransformOrigin();
                        console.log('Transform origin:', config.transformOrigin);
                        const $target = $('#' + data.targetElementId);
                        if ($target.length) {
                            gsap.set($target[0], { transformOrigin: config.transformOrigin });
                        }
                        break;
                    case 'scale':
                        config.scale = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 1.5 : 1) : 
                            getAnimationValue(value, 1.5);
                        break;
                    case 'skew':
                        const skewValue = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 45 : 0) : 
                            getAnimationValue(value, 45);
                        config.skewX = skewValue;
                        config.skewY = skewValue;
                        break;
                    case 'translate':
                        const translateValue = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 100 : 0) : 
                            getAnimationValue(value, 100);
                        config.x = translateValue;
                        config.y = translateValue;
                        break;
                    case 'translateX':
                        config.x = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 100 : 0) : 
                            getAnimationValue(value, 100);
                        break;
                    case 'translateY':
                        config.y = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 100 : 0) : 
                            getAnimationValue(value, 100);
                        break;
                    case 'transform':
                        // Use valueTo from editor if available, otherwise use default
                        config.transform = data.valueTo || 
                            (typeof value === 'string' ? value : 'scale(1) rotate(0deg)');
                        
                        // If valueFrom is specified, use it as the starting transform
                        if (data.valueFrom) {
                            config.startAt = {
                                transform: data.valueFrom
                            };
                        }
                        break;
                    case 'opacity':
                        config.opacity = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 1 : 0) : 
                            booleanToNumber;
                        break;
                    case 'fill':
                        config.fill = getColorValue(normalizedValue);
                        break;
                }
            }

            if (data.animationType === 'svg' && data.svgAttribute) {
                console.log('SVG attribute:', data.svgAttribute);
                switch (data.svgAttribute) {
                    case 'fill':
                    case 'color':
                        config[data.svgAttribute] = getColorValue(normalizedValue);
                        break;
                    case 'fill-opacity':
                    case 'stroke-opacity':
                        config[data.svgAttribute] = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 1 : 0) : 
                            getAnimationValue(value, 0.5);
                        break;
                    case 'stroke-width':
                        config[data.svgAttribute] = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 2 : 0) : 
                            getAnimationValue(value, 2);
                        break;
                    case 'stroke-dasharray':
                        config[data.svgAttribute] = value || '10';
                        break;
                    case 'stroke-dashoffset':
                        config[data.svgAttribute] = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 20 : 0) : 
                            getAnimationValue(value, 20);
                        break;
                    case 'x':
                    case 'y':
                    case 'cx':
                    case 'cy':
                    case 'r':
                    case 'rx':
                    case 'ry':
                        config[data.svgAttribute] = typeof normalizedValue === 'boolean' ? 
                            (normalizedValue ? 10 : 0) : 
                            getAnimationValue(value, 10);
                        break;
                    case 'points':
                    case 'd':
                        if (data.animationEffect === 'morphSVG') {
                            config[data.svgAttribute] = value || "M0,0 C100,0 100,100 0,100z";
                        }
                        break;
                    default:
                        if (data.svgAttribute) {
                            config[data.svgAttribute] = typeof normalizedValue === 'boolean' ? 
                                (normalizedValue ? 100 : 0) : 
                                getAnimationValue(value, 100);
                        }
                }
            }

            if (!data.animationEffect && !data.svgAttribute) {
                config.opacity = typeof normalizedValue === 'boolean' ? 
                    (normalizedValue ? 1 : 0) : 
                    booleanToNumber;
            }

            config.onComplete = function() {
                console.log('Animation complete');
                updateStatus('stopped');
            };

            config.onRepeat = function() {
                console.log('Animation repeating');
                updateStatus('playing');
            };

            console.log('Final animation config:', config);
            return config;
        }

        // Configure GSAP ticker for better performance
        gsap.ticker.lagSmoothing(500, 33);
        gsap.ticker.fps(60);

        // Function to check initial states of all OIDs using socket
        function checkInitialStates() {
            console.log('Checking initial OID states...');
            
            // Collect all OIDs to check
            const oidsToCheck = [
                data.playOid,
                data.pauseOid,
                data.resumeOid,
                data.stopOid,
                data.reverseOid
            ].filter(oid => oid); // Remove undefined/empty OIDs

            if (oidsToCheck.length === 0) return;

            // Get all states at once using socket
            vis.conn.getStates(oidsToCheck, function(err, states) {
                if (err) {
                    console.error('Error getting states:', err);
                    return;
                }

                console.log('Got initial states:', states);

                // Check each OID's value from states
                if (data.playOid && states[data.playOid]) {
                    checkOidConditions(data.playOid, states[data.playOid].val);
                }
                
                if (data.pauseOid && states[data.pauseOid]) {
                    checkOidConditions(data.pauseOid, states[data.pauseOid].val);
                }
                
                if (data.resumeOid && states[data.resumeOid]) {
                    checkOidConditions(data.resumeOid, states[data.resumeOid].val);
                }
                
                if (data.stopOid && states[data.stopOid]) {
                    checkOidConditions(data.stopOid, states[data.stopOid].val);
                }
                
                if (data.reverseOid && states[data.reverseOid]) {
                    checkOidConditions(data.reverseOid, states[data.reverseOid].val);
                }
            });
        }

        // Function to normalize boolean-like values
        function normalizeBooleanValue(value) {
            if (typeof value === 'boolean') return value;
            if (typeof value === 'number') return value !== 0;
            if (typeof value === 'string') {
                const lowered = value.toLowerCase();
                if (lowered === 'true' || lowered === '1') return true;
                if (lowered === 'false' || lowered === '0') return false;
            }
            return value;
        }

        // Function to check condition
        function checkCondition(value, condition, compareValue) {
            console.log('Checking condition:', { value, condition, compareValue });
            
            if (!condition || condition === 'exists') return true;
            
            // First try exact string comparison if both are strings
            if (typeof value === 'string' && typeof compareValue === 'string') {
                const result = condition === 'equal' ? 
                    value === compareValue : 
                    value !== compareValue;
                console.log('String comparison result:', result);
                return result;
            }
            
            // Then try numeric comparison if both can be parsed as numbers
            const val = parseFloat(value);
            const compare = parseFloat(compareValue);
            
            if (!isNaN(val) && !isNaN(compare)) {
                let result;
                switch (condition) {
                    case 'equal': result = val === compare; break;
                    case 'not_equal': result = val !== compare; break;
                    case 'less_than': result = val < compare; break;
                    case 'less_equal': result = val <= compare; break;
                    case 'greater_than': result = val > compare; break;
                    case 'greater_equal': result = val >= compare; break;
                    default: result = false;
                }
                console.log('Numeric comparison result:', result);
                return result;
            }
            
            // Finally fall back to boolean comparison only if explicitly boolean-like
            const normalizedValue = normalizeBooleanValue(value);
            const normalizedCompare = normalizeBooleanValue(compareValue);
            
            if (typeof normalizedValue === 'boolean' && typeof normalizedCompare === 'boolean') {
                const result = condition === 'equal' ? 
                    normalizedValue === normalizedCompare : 
                    normalizedValue !== normalizedCompare;
                console.log('Boolean comparison result:', result);
                return result;
            }
            
            // Default fallback - strict equality
            const result = condition === 'equal' ? 
                value === compareValue : 
                value !== compareValue;
            console.log('Default comparison result:', result);
            return result;
        }

        // Store all control conditions for the same OID
        var oidControlConditions = {};

        // Function to bind OID and initialize value
        function bindControlOid(oid, condition, compareValue, action, controlType) {
            if (!oid) return;
            
            console.log('Binding control OID:', { oid, condition, compareValue, controlType });
            
            // Register this control condition
            registerControlCondition(oid, controlType, condition, compareValue, action);
            
            // Only bind the OID once for value changes
            if (!oidControlConditions[oid].initialized) {
                function handleValueChange(newVal) {
                    console.log('OID value changed:', { 
                        oid, 
                        newVal,
                        activeControls: {...activeControls}
                    });
                    
                    // Check all conditions for this OID
                    checkOidConditions(oid, newVal);
                }
                
                // Initialize binding
                initializeOidBinding(oid, handleValueChange);
                oidControlConditions[oid].initialized = true;
            }
        }

        // Function to register a control condition for an OID
        function registerControlCondition(oid, controlType, condition, compareValue, action) {
            if (!oidControlConditions[oid]) {
                oidControlConditions[oid] = [];
            }
            
            oidControlConditions[oid].push({
                controlType,
                condition,
                compareValue,
                action
            });
            
            console.log('Registered control condition:', {
                oid,
                controlType,
                condition,
                compareValue
            });
        }

        // Function to check all conditions for an OID value
        function checkOidConditions(oid, newVal) {
            if (!oidControlConditions[oid]) return;
            
            console.log('Checking conditions for OID:', {
                oid,
                newVal,
                conditions: oidControlConditions[oid]
            });
            
            // Check each control condition
            oidControlConditions[oid].forEach(control => {
                const conditionMet = checkCondition(newVal, control.condition, control.compareValue);
                
                console.log('Condition check result:', {
                    controlType: control.controlType,
                    newVal,
                    condition: control.condition,
                    compareValue: control.compareValue,
                    conditionMet
                });
                
                if (conditionMet) {
                    console.log('Condition met for:', control.controlType);
                    // In view mode, allow automatic animations
                    if (!vis.editMode) {
                        if (activateControl(control.controlType)) {
                            control.action();
                        }
                    } else {
                        console.log('Animation condition met but skipped in edit mode');
                    }
                }
            });
        }

        // Initialize control buttons and OID bindings
        function initializeControls() {
            // Subscribe to all OIDs first
            subscribeToControlOids();
            
            // Check initial states after a short delay to ensure all OIDs are subscribed
            setTimeout(checkInitialStates, 100);
            
            // Add vis-unselectable class to all control buttons
            $div.find('.play-btn, .pause-btn, .resume-btn, .stop-btn, .reverse-btn').addClass('vis-unselectable');
            
            // Button controls
            $div.find('.play-btn').on('mousedown', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (activateControl('play')) {
                    startAnimation(true, true);
                }
            });

            $div.find('.pause-btn').on('mousedown', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (activateControl('pause') && currentTween) {
                    currentTween.pause();
                    updateStatus('paused');
                }
            });

            $div.find('.resume-btn').on('mousedown', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (activateControl('resume') && currentTween) {
                    currentTween.play();
                    updateStatus('playing');
                }
            });

            $div.find('.stop-btn').on('mousedown', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (activateControl('stop') && currentTween) {
                    currentTween.pause(0);
                    updateStatus('stopped');
                }
            });

            $div.find('.reverse-btn').on('mousedown', function(e) {
                e.preventDefault();
                e.stopPropagation();
                if (activateControl('reverse') && currentTween) {
                    currentTween.reverse();
                    updateStatus('reversed');
                }
            });

            // OID controls with logging
            console.log('Setting up OID controls with conditions...');
            
            if (data.playOid) {
                console.log('Setting up play OID:', {
                    oid: data.playOid,
                    condition: data.playCondition,
                    compareValue: data.playValue
                });
                bindControlOid(data.playOid, data.playCondition, data.playValue, function() {
                    console.log('Play condition met, starting animation');
                    startAnimation(true);
                }, 'play');
            }

            if (data.pauseOid) {
                console.log('Setting up pause OID:', {
                    oid: data.pauseOid,
                    condition: data.pauseCondition,
                    compareValue: data.pauseValue
                });
                bindControlOid(data.pauseOid, data.pauseCondition, data.pauseValue, function() {
                    if (currentTween) {
                        console.log('Pause condition met, pausing animation');
                        currentTween.pause();
                        updateStatus('paused');
                    }
                }, 'pause');
            }

            if (data.resumeOid) {
                console.log('Setting up resume OID:', {
                    oid: data.resumeOid,
                    condition: data.resumeCondition,
                    compareValue: data.resumeValue
                });
                bindControlOid(data.resumeOid, data.resumeCondition, data.resumeValue, function() {
                    if (currentTween) {
                        console.log('Resume condition met, resuming animation');
                        currentTween.play();
                        updateStatus('playing');
                    }
                }, 'resume');
            }

            if (data.stopOid) {
                console.log('Setting up stop OID:', {
                    oid: data.stopOid,
                    condition: data.stopCondition,
                    compareValue: data.stopValue
                });
                bindControlOid(data.stopOid, data.stopCondition, data.stopValue, function() {
                    if (currentTween) {
                        console.log('Stop condition met, stopping animation');
                        currentTween.pause(0);
                        updateStatus('stopped');
                    }
                }, 'stop');
            }

            if (data.reverseOid) {
                console.log('Setting up reverse OID:', {
                    oid: data.reverseOid,
                    condition: data.reverseCondition,
                    compareValue: data.reverseValue
                });
                bindControlOid(data.reverseOid, data.reverseCondition, data.reverseValue, function() {
                    if (currentTween) {
                        console.log('Reverse condition met, reversing animation');
                        currentTween.reverse();
                        updateStatus('reversed');
                    }
                }, 'reverse');
            }
        }

        // Initialize controls
        initializeControls();

        // Return destroy function
        return function() {
            try {
                console.log('Cleaning up widget:', widgetID);
                
                // Kill current animation if exists
                if (currentTween) {
                    console.log('Killing current animation');
                    currentTween.kill();
                }

                // Unsubscribe from all OIDs with namespaces
                subscribedOids.forEach(function(oid) {
                    console.log('Unsubscribing from OID:', oid);
                    vis.states.unbind(oid + '.val');
                    vis.conn.unsubscribe(oid);
                });
                
                // Clear subscribed OIDs array
                subscribedOids = [];
                
                // Reset ticker settings
                gsap.ticker.lagSmoothing(500, 33);
                
            } catch (e) {
                console.error('Error during cleanup:', e);
            }
        };
    }
};

vis.binds['gsap-animation'].showVersion();