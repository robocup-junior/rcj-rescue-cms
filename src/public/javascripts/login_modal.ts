$(document).ready(function() {
    $('#modalLoginForm').on('submit', function(e) {
        e.preventDefault();
        const username = $('#modalUsername').val();
        const password = $('#modalPassword').val();
        const $btn = $('#modalLoginForm').find('button[type="submit"]');
        const $text = $btn.find('.login-text');
        const originalText = $('#translateLogin').text() || 'Login';

        $btn.prop('disabled', true);
        $text.html('<i class="fas fa-spinner fa-spin mr-2"></i> Processing...');

        $.post('/api/auth/login', { username, password })
            .done(function() {
                window.location.reload();
            })
            .fail(function() {
                $('#modalLoginError').fadeIn();
                $btn.prop('disabled', false);
                $text.text(originalText);
                // Shake effect for error
                $('.premium-modal-content').addClass('shake');
                setTimeout(() => $('.premium-modal-content').removeClass('shake'), 500);
            });
    });

    // Clear error when typing
    $('#modalUsername, #modalPassword').on('input', function() {
        $('#modalLoginError').fadeOut();
    });
});

export {};
